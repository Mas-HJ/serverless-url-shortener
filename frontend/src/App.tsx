import React from "react";
import { ShortenerForm } from "./components/ShortenerForm";
import { StatsPanel } from "./components/StatsPanel";

export const App: React.FC = () => {
  return (
    <div
      style={{
        maxWidth: 600,
        margin: "2rem auto",
        fontFamily: "system-ui"
      }}
    >
      <h1 style={{ textAlign: "center" }}>Serverless URL Shortener</h1>
      <p style={{ textAlign: "center", marginBottom: "1rem" }}>
        Backend: AWS Lambda + API Gateway + DynamoDB • Frontend: React + Redux Toolkit
      </p>
      <ShortenerForm />
      <StatsPanel />
    </div>
  );
};

export default App;
