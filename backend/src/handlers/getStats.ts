import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { getUrlRecord } from "../db";
import { JSON_CORS_HEADERS } from "../cors";

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
    try {
        const shortCode = event.pathParameters?.code;
        if (!shortCode) {
            return {
                statusCode: 400,
                headers: JSON_CORS_HEADERS,
                body: JSON.stringify({ message: "Missing short code" })
            };
        }

        const record = await getUrlRecord(shortCode);
        if (!record) {
            return {
                statusCode: 404,
                headers: JSON_CORS_HEADERS,
                body: JSON.stringify({ message: "Not found" })
            };
        }

        return {
            statusCode: 200,
            headers: JSON_CORS_HEADERS,
            body: JSON.stringify(record)
        };
    } catch (err) {
        console.error("Error getting stats", err);
        return {
            statusCode: 500,
            headers: JSON_CORS_HEADERS,
            body: JSON.stringify({ message: "Internal server error" })
        };
    }
};
