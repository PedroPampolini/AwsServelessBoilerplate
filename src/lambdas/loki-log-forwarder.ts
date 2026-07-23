import { CloudWatchLogsEvent } from "aws-lambda";
import { gunzipSync } from "zlib";
import pino from "pino";

const logger = pino({ name: "LokiForwarder" });

interface LogEvent {
  id: string;
  timestamp: number;
  message: string;
}

interface CloudWatchLogsData {
  messageType: string;
  owner: string;
  logGroup: string;
  logStream: string;
  subscriptionFilters: string[];
  logEvents: LogEvent[];
}

interface LokiStream {
  stream: Record<string, string>;
  values: [string, string][];
}

const LOKI_URL = process.env.GRAFANA_LOKI_URL;
const LOKI_USERNAME = process.env.GRAFANA_INSTANCE_NAME;
const LOKI_TOKEN = process.env.GRAFANA_LOKI_WRITE;

const PUSH_ENABLED =
  !process.env.LOKI_PUSH_DISABLED ||
  process.env.LOKI_PUSH_DISABLED !== "true";

if (PUSH_ENABLED && (!LOKI_URL || !LOKI_USERNAME || !LOKI_TOKEN)) {
  logger.error(
    "Missing GRAFANA_LOKI_URL, GRAFANA_INSTANCE_NAME, or GRAFANA_LOKI_WRITE env vars",
  );
}

function extractLambdaName(logGroup: string): string {
  const parts = logGroup.split("/");
  return parts[parts.length - 1];
}

function tryParseJson(str: string): Record<string, unknown> | null {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

function pinoLevelToString(level: number): string {
  const map: Record<number, string> = {
    10: "trace",
    20: "debug",
    30: "info",
    40: "warn",
    50: "error",
    60: "fatal",
  };
  return map[level] ?? "info";
}

function flattenLogEntry(parsed: Record<string, unknown>): Record<string, unknown> {
  const entry = { ...parsed };
  const req = entry.req as Record<string, unknown> | undefined;
  const res = entry.res as Record<string, unknown> | undefined;
  if (req?.method) entry.method = req.method;
  if (req?.url) entry.url = req.url;
  if (res?.statusCode) entry.status = res.statusCode;
  return entry;
}

export const handler = async (event: CloudWatchLogsEvent) => {
  if (!PUSH_ENABLED) {
    logger.info("Loki push disabled via LOKI_PUSH_DISABLED");
    return;
  }

  if (!LOKI_URL || !LOKI_USERNAME || !LOKI_TOKEN) {
    logger.error("Missing Loki configuration, skipping");
    return;
  }

  const raw = Buffer.from(event.awslogs.data, "base64");
  const decoded: CloudWatchLogsData = JSON.parse(
    gunzipSync(raw).toString("utf-8"),
  );

  if (decoded.messageType !== "DATA_MESSAGE") return;

  const lambdaName = extractLambdaName(decoded.logGroup);
  const streams = new Map<string, LokiStream>();

  for (const logEvent of decoded.logEvents) {
    const message = logEvent.message.trim();
    if (!message) continue;

    const parsed = tryParseJson(message);
    if (!parsed) continue;

    const level = pinoLevelToString((parsed.level as number) ?? 30);
    const context = (parsed.context as string) ?? "unknown";
    const service = (parsed.service as string) ?? "unknown";

    const labels = JSON.stringify({ service, context, level, lambda: lambdaName });
    const existing = streams.get(labels);

    const timestamp = String(logEvent.timestamp * 1_000_000);

    const enriched = flattenLogEntry(parsed);
    const logLine = JSON.stringify(enriched);

    if (existing) {
      existing.values.push([timestamp, logLine]);
    } else {
      streams.set(labels, {
        stream: { service, context, level, lambda: lambdaName },
        values: [[timestamp, logLine]],
      });
    }
  }

  if (streams.size === 0) {
    logger.debug("No parseable JSON log events found in this batch");
    return;
  }

  const payload = { streams: Array.from(streams.values()) };
  const auth = Buffer.from(`${LOKI_USERNAME}:${LOKI_TOKEN}`).toString(
    "base64",
  );

  const response = await fetch(`${LOKI_URL}/loki/api/v1/push`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    logger.error(
      { status: response.status, response: text },
      "Loki push failed",
    );
    throw new Error(`Loki push failed: ${response.status} ${text}`);
  }

  logger.info(
    { streams: payload.streams.length, logGroup: decoded.logGroup },
    "Logs forwarded to Loki",
  );
};
