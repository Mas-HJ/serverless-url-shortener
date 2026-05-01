import { APIGatewayProxyHandlerV2, APIGatewayProxyEventV2 } from "aws-lambda";
import { generateShortCode, isValidUrl } from "../utils";
import { putUrlRecord } from "../db";
import { UrlRecord } from "../types";
import { JSON_CORS_HEADERS } from "../cors";

const MAX_BODY_BYTES = 4096;
const MAX_COLLISION_RETRIES = 5;

function resolveBaseUrl(event: APIGatewayProxyEventV2): string {
    if (process.env.BASE_URL) return process.env.BASE_URL.replace(/\/$/, "");
    const { domainName, stage } = event.requestContext;
    return `https://${domainName}/${stage}`;
}

function jsonResponse(statusCode: number, body: unknown) {
    return {
        statusCode,
        headers: JSON_CORS_HEADERS,
        body: JSON.stringify(body)
    };
}

interface CreateShortUrlBody {
    longUrl: string;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
    try {
        if (!event.body) return jsonResponse(400, { message: "Missing body" });
        if (event.body.length > MAX_BODY_BYTES) {
            return jsonResponse(413, { message: "Body too large" });
        }

        let body: Partial<CreateShortUrlBody>;
        try {
            body = JSON.parse(event.body) as Partial<CreateShortUrlBody>;
        } catch {
            return jsonResponse(400, { message: "Invalid JSON" });
        }

        const longUrl = body.longUrl?.trim();
        if (!longUrl || !isValidUrl(longUrl)) {
            return jsonResponse(400, { message: "Invalid or missing longUrl" });
        }

        let shortCode: string | null = null;
        for (let i = 0; i < MAX_COLLISION_RETRIES; i++) {
            const candidate = generateShortCode(7);
            const record: UrlRecord = {
                shortCode: candidate,
                longUrl,
                createdAt: new Date().toISOString(),
                clickCount: 0
            };
            if (await putUrlRecord(record)) {
                shortCode = candidate;
                break;
            }
        }

        if (!shortCode) {
            return jsonResponse(503, {
                message: "Could not allocate a unique short code, please retry"
            });
        }

        const shortUrl = `${resolveBaseUrl(event)}/u/${shortCode}`;
        return jsonResponse(200, { shortCode, shortUrl, longUrl });
    } catch (err) {
        console.error("Error creating short URL", err);
        return jsonResponse(500, { message: "Internal server error" });
    }
};
