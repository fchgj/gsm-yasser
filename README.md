<title>GSM Yasser</title>
<style>
  *,
  *::before,
  *::after {
    box-sizing: border-box;
    font-family: "Segoe UI", Tahoma, Arial, sans-serif;
  }

  html {
    max-width: 100%;
    overflow-x: hidden;
  }

  body {
    margin: 0;
    min-height: 100vh;
    background: #0f172a;
    color: #f8fafc;
    text-align: center;
    padding: 20px 14px;
    line-height: 1.6;
    overflow-x: hidden;
  }

  .container {
    width: 100%;
    max-width: 500px;
    margin: 0 auto;
  }

  h1 {
    font-size: 28px;
    margin: 24px 0 10px;
    line-height: 1.3;
  }

  p {
    color: #cbd5e1;
    line-height: 1.65;
    margin: 0 0 14px;
  }

  .card {
    background: #1e293b;
    border: 1px solid #334155;
    padding: 20px;
    border-radius: 16px;
    margin: 15px 0;
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.25);
  }

  .card h3 {
    margin: 0 0 12px;
    font-size: 18px;
  }

  input {
    width: 100%;
    padding: 12px 14px;
    border-radius: 10px;
    border: 1px solid #334155;
    background: #0f172a;
    color: #f8fafc;
    font-size: 15px;
    margin-bottom: 10px;
    outline: none;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  input:focus,
  input:focus-visible {
    border-color: #22d3ee;
    box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.2);
  }

  .code-box {
    background: #0f172a;
    border: 1px solid #1e293b;
    padding: 12px;
    border-radius: 10px;
    word-break: break-all;
    font-size: 14px;
    margin: 10px 0;
    direction: ltr;
    font-family: Consolas, "Courier New", monospace;
  }

  button {
    width: 100%;
    padding: 13px 16px;
    border: 0;
    border-radius: 12px;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    margin-top: 10px;
    transition: transform 0.12s ease, filter 0.18s ease, opacity 0.18s ease;
  }

  button:hover:not(:disabled) {
    filter: brightness(1.06);
  }

  button:active:not(:disabled) {
    transform: translateY(1px);
  }

  button:focus-visible {
    outline: 3px solid #f8fafc;
    outline-offset: 2px;
  }

  button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-primary {
    background: #06b6d4;
    color: #04131c;
  }

  .btn-copy {
    background: #22c55e;
    color: #052e16;
  }

  .btn-share {
    background: #3b82f6;
    color: #ffffff;
  }

  .btn-top {
    background: #f59e0b;
    color: #1c1202;
  }

  .btn-download {
    background: #f8fafc;
    color: #0f172a;
  }

  .status {
    font-size: 13px;
    color: #fbbf24;
    margin-top: 8px;
    min-height: 20px;
  }
</style>
