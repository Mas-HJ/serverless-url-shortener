import React, { useState } from "react";
import { useAppDispatch, useAppSelector } from "../hooks";
import { fetchStats } from "../features/urlSlice";

export const StatsPanel: React.FC = () => {
  const dispatch = useAppDispatch();
  const { latestStats, loading, error } = useAppSelector((s) => s.url);
  const [shortCode, setShortCode] = useState("");

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = shortCode.trim();
    if (!trimmed) return;
    dispatch(fetchStats(trimmed));
  };

  return (
    <div
      style={{
        border: "1px solid #ddd",
        padding: "1rem",
        borderRadius: 8
      }}
    >
      <h2>Stats</h2>
      <form onSubmit={onSubmit}>
        <input
          type="text"
          placeholder="Short code e.g. abc123"
          value={shortCode}
          onChange={(e) => setShortCode(e.target.value)}
          style={{ width: "100%", padding: "0.5rem", marginBottom: "0.5rem" }}
        />
        <button type="submit" disabled={loading} style={{ padding: "0.5rem 1rem" }}>
          {loading ? "Loading..." : "Get Stats"}
        </button>
      </form>

      {error && <p style={{ color: "red" }}>Error: {error}</p>}

      {latestStats && (
        <div style={{ marginTop: "0.5rem" }}>
          <p>
            <strong>Short code:</strong> {latestStats.shortCode}
          </p>
          <p>
            <strong>Original URL:</strong> {latestStats.longUrl}
          </p>
          <p>
            <strong>Created:</strong>{" "}
            {new Date(latestStats.createdAt).toLocaleString()}
          </p>
          <p>
            <strong>Clicks:</strong> {latestStats.clickCount}
          </p>
          {latestStats.lastAccessedAt && (
            <p>
              <strong>Last accessed:</strong>{" "}
              {new Date(latestStats.lastAccessedAt).toLocaleString()}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
