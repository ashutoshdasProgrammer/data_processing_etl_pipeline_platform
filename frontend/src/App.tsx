// Upload CSV/JSON
// Show Processing Status
// Show Logs
// Show Statistics

import React, { useState, useCallback } from "react";
// Importing icons from lucide-react for visual elements
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  Loader2,
  BarChart3,
  Activity,
  XCircle,
  Database,
} from "lucide-react";

// ============================================
// TYPE DEFINITIONS
// ============================================
// Defines the structure of a single log entry
interface ProcessingLog {
  id: number; // Unique identifier for each log
  message: string; // The log message content
  type: "info" | "success" | "error"; // Type determines color/icon
  timestamp: Date; // When the log was created
}

// Defines the structure of processing statistics
interface ProcessingStats {
  totalRows: number; // Total number of rows/records in the file
  validRows: number; // Rows with no missing/empty values
  errorRows: number; // Rows that have missing/empty values
  columns: string[]; // List of column headers detected
  fileSize: string; // Formatted file size (e.g., "1.5 MB")
  processingTimeMs: number | null; // Time taken to process in milliseconds
}

// ============================================
// MAIN APP COMPONENT
// ============================================
const App: React.FC = () => {
  // STATE MANAGEMENT
  // ============================================
  const [file, setFile] = useState<File | null>(null); // Currently selected file
  const [isProcessing, setIsProcessing] = useState<boolean>(false); // Loading state during processing
  const [logs, setLogs] = useState<ProcessingLog[]>([]); // Array of all processing logs
  const [stats, setStats] = useState<ProcessingStats | null>(null); // Processed file statistics
  const [error, setError] = useState<string | null>(null); // Error message if something fails

  // ============================================
  // HELPER FUNCTIONS
  // ============================================

  /**
   * Adds a new log entry to the logs array
   * @param message - The log message text
   * @param type - The type of log (info, success, error)
   */
  const addLog = useCallback(
    (message: string, type: "info" | "success" | "error" = "info") => {
      setLogs((prev) => [
        ...prev,
        {
          id: Date.now(), // Use timestamp as unique ID
          message,
          type,
          timestamp: new Date(), // Current time for the log
        },
      ]);
    },
    [],
  );

  /**
   * Converts bytes to human-readable file size
   * @param bytes - Number of bytes
   * @returns Formatted string (e.g., "1.5 MB")
   */
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  /**
   * Parses CSV text into an array of objects
   * Handles quoted values and trims whitespace
   * @param text - Raw CSV text content
   * @returns Array of objects where keys are headers and values are row data
   */
  const processCSV = async (text: string): Promise<any[]> => {
    // Split by newline to get rows
    const lines = text.split("\n");
    // Parse headers from first line, removing quotes and trimming
    const headers = lines[0]
      .split(",")
      .map((h) => h.trim().replace(/^"|"$/g, ""));
    const data = [];

    // Process each data row (skip header row)
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim()) {
        // Skip empty lines
        // Split by comma and clean each value
        const values = lines[i]
          .split(",")
          .map((v) => v.trim().replace(/^"|"$/g, ""));
        const row: any = {};
        // Map each value to its corresponding header
        headers.forEach((header, idx) => {
          row[header] = values[idx] || ""; // Use empty string if value missing
        });
        data.push(row);
      }
    }
    return data;
  };

  /**
   * Parses JSON text into an array of objects
   * Handles both array and single object JSON
   * @param text - Raw JSON text content
   * @returns Array of objects
   */
  const processJSON = async (text: string): Promise<any[]> => {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed; // Already an array
    } else if (typeof parsed === "object" && parsed !== null) {
      return [parsed]; // Wrap single object in array
    }
    throw new Error("JSON must be an array or object");
  };

  /**
   * Handles file selection from the file input
   * Updates state and adds a log entry
   */
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setError(null); // Clear any previous errors
      setStats(null); // Clear previous statistics
      setLogs([]); // Clear previous logs
      addLog(
        `File selected: ${selectedFile.name} (${formatFileSize(selectedFile.size)})`,
        "info",
      );
    }
  };

  /**
   * Main processing function - orchestrates the entire file processing workflow
   * Reads file, parses based on type, validates data, and generates statistics
   */
  const handleProcess = async () => {
    if (!file) {
      setError("Please select a file first");
      return;
    }

    setIsProcessing(true);
    setError(null);
    addLog(`Uploading file: ${file.name}`, "info");

    try {
      const form = new FormData();
      form.append("file", file);

      const apiBase = "http://localhost:3000";
      const resp = await fetch(`${apiBase}/fileUpload/upload`, {
        method: "POST",
        body: form,
      });

      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Upload failed: ${resp.status} ${text}`);
      }

      const body = await resp.json();
      const jobId = body.data?.jobId;
      addLog(`File uploaded, job ${jobId}`, "info");

      // Poll for job status
      const poll = async () => {
        try {
          const statusResp = await fetch(
            `${apiBase}/fileUpload/status/${jobId}`,
          );
          const statusBody = await statusResp.json();
          const state = statusBody.data?.state;

          if (state === "completed") {
            const result = statusBody.data?.result;
            const columns =
              result?.processedData && result.processedData.length > 0
                ? Object.keys(result.processedData[0])
                : [];
            const newStats: ProcessingStats = {
              totalRows: result?.totalRows || 0,
              validRows: result?.validRows || 0,
              errorRows: result?.errorRows || 0,
              columns,
              fileSize: formatFileSize(file.size),
              processingTimeMs: null,
            };
            setStats(newStats);
            addLog(
              `Processing complete on server: ${newStats.totalRows} rows`,
              "success",
            );
            setIsProcessing(false);
            return;
          }

          if (state === "failed") {
            const reason = statusBody.data?.failedReason || "Unknown";
            setError(`Processing failed: ${reason}`);
            addLog(`Processing failed: ${reason}`, "error");
            setIsProcessing(false);
            return;
          }

          // still queueing/processing
          setTimeout(poll, 1000);
        } catch (e: any) {
          setError("Failed to poll job status from backend");
          addLog(`Polling error: ${e?.message || e}`, "error");
          setIsProcessing(false);
        }
      };

      poll();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "An unknown error occurred";
      setError(errorMessage);
      addLog(`Error: ${errorMessage}`, "error");
      setIsProcessing(false);
    }
  };

  /**
   * Resets the entire application state
   * Clears file, stats, logs, and errors
   */
  const handleReset = () => {
    setFile(null);
    setStats(null);
    setLogs([]);
    setError(null);
    addLog("Reset application state", "info");
  };

  /**
   * Formats a Date object into a readable time string
   * @param date - Date to format
   * @returns Time string (e.g., "02:30:45 PM")
   */
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  // ============================================
  // RENDER UI
  // ============================================
  return (
    // Main container with gradient background (70% neutral colors: stone and neutral shades)
    <div className="min-h-screen bg-gradient-to-br from-stone-50 to-neutral-100">
      {/* HEADER SECTION - Sticky navigation bar */}
      <header className="bg-white border-b border-neutral-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-3">
            {/* Icon container */}
            <div className="p-2 bg-neutral-800 rounded-lg">
              <Database className="w-5 h-5 text-white" />
            </div>
            {/* Title and description */}
            <div>
              <h1 className="text-xl font-semibold text-neutral-800">
                Data Processor
              </h1>
              <p className="text-sm text-neutral-500">
                Upload and process CSV/JSON files
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Grid layout: 1 column for upload on left, 2 columns for stats/logs on right */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* ============================================
              LEFT COLUMN - FILE UPLOAD SECTION
              ============================================ */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden sticky top-20">
              <div className="p-6">
                <h2 className="text-lg font-semibold text-neutral-800 mb-4 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-neutral-600" />
                  Upload File
                </h2>

                <div className="space-y-4">
                  {/* Drag-and-drop file upload area */}
                  <div
                    className={`relative border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                      file
                        ? "border-green-300 bg-green-50"
                        : "border-neutral-300 bg-neutral-50 hover:bg-neutral-100"
                    }`}
                  >
                    {/* Hidden file input that covers the area */}
                    <input
                      type="file"
                      accept=".csv,.json"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      disabled={isProcessing}
                    />
                    <FileText
                      className={`w-10 h-10 mx-auto mb-2 ${file ? "text-green-600" : "text-neutral-400"}`}
                    />
                    <p className="text-sm text-neutral-600">
                      {file ? file.name : "Click or drag CSV/JSON file here"}
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Supports .csv and .json
                    </p>
                  </div>

                  {/* Action buttons: Process and Reset */}
                  <div className="flex gap-2">
                    <button
                      onClick={handleProcess}
                      disabled={!file || isProcessing}
                      className="flex-1 bg-neutral-800 text-white px-4 py-2 rounded-lg hover:bg-neutral-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center gap-2"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <Activity className="w-4 h-4" />
                          Process File
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleReset}
                      disabled={isProcessing}
                      className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors disabled:opacity-50 font-medium"
                    >
                      Reset
                    </button>
                  </div>

                  {/* Error message display */}
                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                      <p className="text-sm text-red-700">{error}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ============================================
              RIGHT COLUMN - STATISTICS & LOGS SECTION
              ============================================ */}
          <div className="lg:col-span-2 space-y-6">
            {/* STATISTICS CARD - Only shown after processing */}
            {stats && (
              <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden">
                <div className="p-6">
                  <h2 className="text-lg font-semibold text-neutral-800 mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-neutral-600" />
                    Statistics
                  </h2>

                  {/* Three metric cards: Total, Valid, Error rows */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    {/* Total rows card */}
                    <div className="bg-stone-50 rounded-lg p-4 border border-stone-200">
                      <p className="text-sm text-neutral-500 mb-1">
                        Total Rows
                      </p>
                      <p className="text-2xl font-bold text-neutral-800">
                        {stats.totalRows.toLocaleString()}
                      </p>
                    </div>

                    {/* Valid rows card (green theme) */}
                    <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                      <p className="text-sm text-green-600 mb-1">Valid Rows</p>
                      <p className="text-2xl font-bold text-green-700">
                        {stats.validRows.toLocaleString()}
                      </p>
                      <p className="text-xs text-green-600 mt-1">
                        {((stats.validRows / stats.totalRows) * 100).toFixed(1)}
                        % of total
                      </p>
                    </div>

                    {/* Error rows card (amber/warning theme) */}
                    <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
                      <p className="text-sm text-amber-600 mb-1">
                        Rows with Issues
                      </p>
                      <p className="text-2xl font-bold text-amber-700">
                        {stats.errorRows.toLocaleString()}
                      </p>
                      <p className="text-xs text-amber-600 mt-1">
                        {((stats.errorRows / stats.totalRows) * 100).toFixed(1)}
                        % of total
                      </p>
                    </div>
                  </div>

                  {/* Column detection display */}
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-medium text-neutral-700 mb-2">
                        Columns Detected
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {stats.columns.map((col, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-1 bg-neutral-100 text-neutral-700 text-xs rounded-md border border-neutral-200"
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Additional metadata: File size and processing time */}
                    <div className="flex justify-between text-sm pt-2 border-t border-neutral-100">
                      <div>
                        <span className="text-neutral-500">File Size:</span>
                        <span className="ml-2 text-neutral-700 font-medium">
                          {stats.fileSize}
                        </span>
                      </div>
                      {stats.processingTimeMs && (
                        <div>
                          <span className="text-neutral-500">
                            Processing Time:
                          </span>
                          <span className="ml-2 text-neutral-700 font-medium">
                            {stats.processingTimeMs.toFixed(2)}ms
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* LOGS CARD - Terminal-style log display */}
            <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden">
              <div className="p-6">
                <h2 className="text-lg font-semibold text-neutral-800 mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-neutral-600" />
                  Processing Logs
                </h2>

                {/* Scrollable log container with dark terminal theme */}
                <div className="bg-neutral-900 rounded-lg p-4 max-h-96 overflow-y-auto">
                  {logs.length === 0 ? (
                    // Empty state message
                    <div className="text-center py-8">
                      <p className="text-neutral-500 text-sm">
                        No logs yet. Upload and process a file to see activity.
                      </p>
                    </div>
                  ) : (
                    // List of all log entries
                    <div className="space-y-2 font-mono text-xs">
                      {logs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-start gap-2 pb-2 border-b border-neutral-800 last:border-0"
                        >
                          {/* Timestamp */}
                          <span className="text-neutral-500 shrink-0">
                            {formatTime(log.timestamp)}
                          </span>
                          {/* Type-specific icon */}
                          {log.type === "success" && (
                            <CheckCircle className="w-3 h-3 text-green-400 mt-0.5 shrink-0" />
                          )}
                          {log.type === "error" && (
                            <XCircle className="w-3 h-3 text-red-400 mt-0.5 shrink-0" />
                          )}
                          {log.type === "info" && (
                            <Activity className="w-3 h-3 text-blue-400 mt-0.5 shrink-0" />
                          )}
                          {/* Log message with type-specific color */}
                          <span
                            className={`${
                              log.type === "error"
                                ? "text-red-400"
                                : log.type === "success"
                                  ? "text-green-400"
                                  : "text-neutral-300"
                            }`}
                          >
                            {log.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
