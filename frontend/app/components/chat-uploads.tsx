"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ApiError, apiRequest, getApiUrl } from "../../lib/api-client";

type DocumentStatus = "pending" | "processing" | "ready" | "failed";

type DocumentRecord = {
  id: string;
  originalFilename: string;
  contentType: string;
  fileSizeBytes: number;
  status: DocumentStatus;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

type ChatUploadsProps = {
  showComposer?: boolean;
  showLibraryActions?: boolean;
};

function isDocumentRecord(value: unknown): value is DocumentRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "originalFilename" in value &&
    typeof value.originalFilename === "string" &&
    "contentType" in value &&
    typeof value.contentType === "string" &&
    "fileSizeBytes" in value &&
    typeof value.fileSizeBytes === "number" &&
    "status" in value &&
    ["pending", "processing", "ready", "failed"].includes(
      String(value.status),
    ) &&
    "failureReason" in value &&
    (typeof value.failureReason === "string" || value.failureReason === null) &&
    "createdAt" in value &&
    typeof value.createdAt === "string" &&
    "updatedAt" in value &&
    typeof value.updatedAt === "string"
  );
}

function formatFileSize(size: number) {
  return size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.status === 429) {
    return "Too many requests. Please wait a moment before trying again.";
  }
  return error instanceof Error ? error.message : fallback;
}

export function ChatUploads({
  showComposer = true,
  showLibraryActions = false,
}: ChatUploadsProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadInProgressRef = useRef(false);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [reload, setReload] = useState(0);
  const [activeDocumentAction, setActiveDocumentAction] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    apiRequest("documents")
      .then((response) => {
        if (
          typeof response !== "object" ||
          response === null ||
          !("documents" in response) ||
          !Array.isArray(response.documents) ||
          !response.documents.every(isDocumentRecord)
        ) {
          throw new Error("The API returned an invalid document list.");
        }
        if (active) {
          setDocuments(response.documents);
          setError("");
        }
      })
      .catch((requestError: unknown) => {
        if (!active) {
          return;
        }
        if (requestError instanceof ApiError && requestError.status === 401) {
          router.replace("/signin");
          return;
        }
        setError(getErrorMessage(requestError, "Could not load recent uploads."));
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reload, router]);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || uploadInProgressRef.current) {
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "txt") {
      setError("Choose a PDF or TXT file.");
      input.value = "";
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError("File size must be 10 MB or less.");
      input.value = "";
      return;
    }

    setError("");
    setNotice("");
    uploadInProgressRef.current = true;
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      await apiRequest("documents", {
        method: "POST",
        body: formData,
      });
      setNotice(`${file.name} uploaded and is waiting to be processed.`);
      setReload((value) => value + 1);
    } catch (uploadError: unknown) {
      if (uploadError instanceof ApiError && uploadError.status === 401) {
        router.replace("/signin");
        return;
      }
      setError(getErrorMessage(uploadError, "Could not upload this file."));
    } finally {
      input.value = "";
      uploadInProgressRef.current = false;
      setIsUploading(false);
    }
  }

  function handleFileAction(
    document: DocumentRecord,
    action: "view" | "download",
  ) {
    setError("");
    setNotice("");
    const path = `documents/${encodeURIComponent(document.id)}/file${
      action === "download" ? "?download=true" : ""
    }`;
    const fileLink = window.document.createElement("a");
    fileLink.href = getApiUrl(path);
    if (action === "view") {
      fileLink.target = "_blank";
      fileLink.rel = "noopener noreferrer";
    } else {
      fileLink.download = document.originalFilename;
    }
    fileLink.hidden = true;
    window.document.body.append(fileLink);
    fileLink.click();
    fileLink.remove();
  }

  async function handleDelete(document: DocumentRecord) {
    if (
      document.status === "processing" ||
      activeDocumentAction !== null ||
      !window.confirm(
        `Delete "${document.originalFilename}"? This cannot be undone.`,
      )
    ) {
      return;
    }

    setError("");
    setNotice("");
    setActiveDocumentAction(`${document.id}:delete`);

    try {
      await apiRequest(`documents/${encodeURIComponent(document.id)}`, {
        method: "DELETE",
      });
      setDocuments((currentDocuments) =>
        currentDocuments.filter((item) => item.id !== document.id),
      );
      setNotice(`${document.originalFilename} was deleted.`);
    } catch (deleteError: unknown) {
      if (deleteError instanceof ApiError && deleteError.status === 401) {
        router.replace("/signin");
        return;
      }
      setError(getErrorMessage(deleteError, "Could not delete this file."));
    } finally {
      setActiveDocumentAction(null);
    }
  }

  return (
    <>
      <section
        className={`chat-recent-uploads${showComposer ? "" : " library-uploads"}`}
        aria-labelledby="recent-uploads-heading"
      >
        <div className="chat-recent-uploads-heading">
          <div>
            <p className="workspace-sidebar-label">
              {showComposer ? "RECENT UPLOADS" : "YOUR LIBRARY"}
            </p>
            <h2 id="recent-uploads-heading">Recent uploads</h2>
          </div>
          {documents.length > 0 && (
            <span className="chat-upload-count">{documents.length}</span>
          )}
        </div>

        {error && (
          <p className="chat-upload-feedback chat-upload-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="chat-upload-feedback chat-upload-notice" role="status">
            {notice}
          </p>
        )}

        {isLoading ? (
          <p className="chat-upload-empty" role="status">
            Loading your uploaded files...
          </p>
        ) : documents.length === 0 ? (
          <p className="chat-upload-empty">
            {showComposer
              ? "Files you upload will appear here."
              : "Your uploaded files will appear here. Upload a PDF or TXT file from a new chat."}
          </p>
        ) : (
          <ul className="chat-upload-list">
            {documents.map((document) => (
              <li className="chat-upload-item" key={document.id}>
                <span className="chat-upload-file-icon" aria-hidden="true">
                  {document.contentType === "application/pdf" ? "PDF" : "TXT"}
                </span>
                <span className="chat-upload-file-info">
                  <strong title={document.originalFilename}>
                    {document.originalFilename}
                  </strong>
                  <span>
                    {formatFileSize(document.fileSizeBytes)} ·{" "}
                    {new Date(document.createdAt).toLocaleDateString()}
                  </span>
                </span>
                <span className={`chat-upload-status chat-upload-status-${document.status}`}>
                  {document.status}
                </span>
                {showLibraryActions && (
                  <div
                    className="chat-upload-actions"
                    role="group"
                    aria-label={`Actions for ${document.originalFilename}`}
                  >
                    <button
                      type="button"
                      disabled={activeDocumentAction !== null}
                      onClick={() => void handleFileAction(document, "view")}
                      aria-label={`View ${document.originalFilename}`}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      disabled={activeDocumentAction !== null}
                      onClick={() => void handleFileAction(document, "download")}
                      aria-label={`Download ${document.originalFilename}`}
                    >
                      Download
                    </button>
                    <button
                      className="chat-upload-delete"
                      type="button"
                      disabled={
                        activeDocumentAction !== null ||
                        document.status === "processing"
                      }
                      onClick={() => void handleDelete(document)}
                      aria-label={`Delete ${document.originalFilename}`}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {showComposer && (
        <>
          <input
            ref={fileInputRef}
            className="chat-upload-input"
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            aria-label="Choose a PDF or TXT file to upload"
            onChange={handleFileChange}
            disabled={isUploading}
          />
          <section className="chat-composer" aria-label="Ask about your documents">
            <button
              className="chat-composer-upload"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              title="Upload a PDF or TXT file"
              aria-label="Upload a PDF or TXT file"
            >
              <span aria-hidden="true">{isUploading ? "…" : "+"}</span>
            </button>
            <div className="chat-composer-main">
              <textarea
                aria-label="Ask anything about your documents"
                placeholder="Ask anything..."
                rows={1}
                disabled
              />
              <div className="chat-composer-footer">
                <span className="chat-composer-hint">
                  {isUploading ? "Uploading file..." : "PDF or TXT · up to 10 MB"}
                </span>
                <span className="chat-composer-status">
                  Chat will be available in the next step
                </span>
                <button
                  className="chat-composer-send"
                  type="button"
                  disabled
                  aria-label="Send message"
                  title="Chat is not connected yet"
                >
                  &uarr;
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
