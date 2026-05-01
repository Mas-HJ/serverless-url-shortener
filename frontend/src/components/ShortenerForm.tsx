import React, { useState } from "react";
import { useAppDispatch, useAppSelector } from "../hooks";
import { createShortUrl } from "../features/urlSlice";

export const ShortenerForm: React.FC = () => {
  const dispatch = useAppDispatch();
  const { loading, latestShortUrl, error } = useAppSelector((s) => s.url);
  const [longUrl, setLongUrl] = useState("");

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = longUrl.trim();
    if (!trimmed) return;
    dispatch(createShortUrl(trimmed));
  };

  return (
    <div
      style={{
        border: "1px solid #ddd",
        padding: "1rem",
        borderRadius: 8,
        marginBottom: "1rem"
      }}
    >
      <h2>Shorten URL</h2>
      <form onSubmit={onSubmit}>
        <input
          type="url"
          placeholder="https://example.com/very/long/url"
          value={longUrl}
          onChange={(e) => setLongUrl(e.target.value)}
          style={{ width: "100%", padding: "0.5rem", marginBottom: "0.5rem" }}
          required
        />
        <button type="submit" disabled={loading} style={{ padding: "0.5rem 1rem" }}>
          {loading ? "Working..." : "Shorten"}
        </button>
      </form>

      {error && <p style={{ color: "red" }}>Error: {error}</p>}

      {latestShortUrl && (
        <div style={{ marginTop: "0.5rem" }}>
          <p>
            <strong>Short URL:</strong>{" "}
            <a href={latestShortUrl.shortUrl} target="_blank" rel="noreferrer">
              {latestShortUrl.shortUrl}
            </a>
          </p>
          <p>
            <strong>Original URL:</strong> {latestShortUrl.longUrl}
          </p>
        </div>
      )}
    </div>
  );
};
