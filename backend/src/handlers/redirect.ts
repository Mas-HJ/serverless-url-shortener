import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { getUrlRecord, incrementClickCount } from "../db";

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
    try {
        const shortCode = event.pathParameters?.code;
        if (!shortCode) {
            return { statusCode: 400, body: "Missing short code" };
        }

        const record = await getUrlRecord(shortCode);
        if (!record) {
            return { statusCode: 404, body: "Not found" };
        }

        await incrementClickCount(shortCode);

        return {
            statusCode: 302,
            headers: {
                Location: record.longUrl,
                "Cache-Control": "no-store",
                "X-Robots-Tag": "noindex, nofollow",
                "Referrer-Policy": "no-referrer"
            },
            body: ""
        };
    } catch (err) {
        console.error("Error in redirect", err);
        return { statusCode: 500, body: "Internal server error" };
    }
};
