import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand
} from "@aws-sdk/lib-dynamodb";
import { UrlRecord } from "./types";

const REGION = process.env.AWS_REGION || "eu-north-1";
const TABLE_NAME = process.env.TABLE_NAME || "UrlTable";

const client = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(client);

export async function getUrlRecord(shortCode: string): Promise<UrlRecord | null> {
  const res = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { shortCode }
    })
  );

  return (res.Item as UrlRecord) ?? null;
}

// Returns true on success, false if the shortCode already exists. Other errors throw.
export async function putUrlRecord(record: UrlRecord): Promise<boolean> {
  try {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: record,
        ConditionExpression: "attribute_not_exists(shortCode)"
      })
    );
    return true;
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) return false;
    throw err;
  }
}

export async function incrementClickCount(shortCode: string): Promise<void> {
  await docClient.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { shortCode },
      UpdateExpression:
        "SET clickCount = if_not_exists(clickCount, :zero) + :incr, lastAccessedAt = :now",
      ExpressionAttributeValues: {
        ":zero": 0,
        ":incr": 1,
        ":now": new Date().toISOString()
      }
    })
  );
}
