import { Injectable, NotFoundException } from "@nestjs/common";
import { McpAccessMode } from "@prisma/client";
import z from "zod/v3";

import {
  DocCreateIncompleteError,
  DocReader,
  DocWriter,
} from "../../../core/doc";
import { PermissionAccess } from "../../../core/permission";
import { Models } from "../../../models";
import { isOrdinaryWorkspaceDoc } from "../../../native";
import { DocumentRetrievalService } from "../retrieval/document";
import { buildDatabaseTools } from "./database-tools";
import {
  abortIfNeeded,
  defineTool,
  toolError,
  toolText,
  type WorkspaceMcpServer,
} from "./tool-utils";

export type {
  WorkspaceMcpServer,
  WorkspaceMcpToolDefinition,
  WorkspaceMcpToolResult,
} from "./tool-utils";

@Injectable()
export class WorkspaceMcpProvider {
  constructor(
    private readonly ac: PermissionAccess,
    private readonly reader: DocReader,
    private readonly writer: DocWriter,
    private readonly retrieval: DocumentRetrievalService,
    private readonly models: Models,
  ) {}

  async for(
    userId: string,
    workspaceId: string,
    accessMode: McpAccessMode = McpAccessMode.READ_ONLY,
  ): Promise<WorkspaceMcpServer> {
    await this.ac.user(userId).workspace(workspaceId).assert("Workspace.Read");

    const readDocument = defineTool({
      name: "read_document",
      title: "Read Document",
      description: "Read a document with given ID",
      parser: z.object({ docId: z.string() }),
      inputSchema: {
        type: "object",
        properties: {
          docId: { type: "string" },
        },
        required: ["docId"],
        additionalProperties: false,
      },
      execute: async ({ docId }, options) => {
        const notFoundError = toolError(`Doc with id ${docId} not found.`);

        const accessible = await this.ac
          .user(userId)
          .workspace(workspaceId)
          .doc(docId)
          .can("Doc.Read");
        if (!accessible) return notFoundError;

        const abortedAfterPermission = abortIfNeeded(options.signal);
        if (abortedAfterPermission) return abortedAfterPermission;

        const content = await this.reader.getDocMarkdown(
          workspaceId,
          docId,
          false,
        );
        if (!content) return notFoundError;

        const abortedAfterRead = abortIfNeeded(options.signal);
        if (abortedAfterRead) return abortedAfterRead;

        return toolText(content.markdown);
      },
    });

    const docSearch = defineTool({
      name: "doc_search",
      title: "Document Search",
      description:
        "Search persisted workspace documents and return bounded passages with Page or canvas locators. Retrieval strategy is selected by the server and never includes files, blobs, attachments, or the web.",
      parser: z.object({
        query: z.string().trim().min(1).max(2000),
        doc_ids: z.array(z.string().min(1).max(128)).max(50).optional(),
        limit: z.number().int().min(1).max(20).optional(),
      }),
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          doc_ids: {
            type: "array",
            items: { type: "string" },
            maxItems: 50,
          },
          limit: { type: "integer", minimum: 1, maximum: 20 },
        },
        required: ["query"],
        additionalProperties: false,
      },
      execute: async ({ query, doc_ids, limit }, options) => {
        const result = await this.retrieval.search(
          { user: userId, workspace: workspaceId },
          query,
          doc_ids,
          limit ?? 10,
          options.signal,
        );
        return toolText(
          JSON.stringify({
            retrieval_mode: result.retrievalMode,
            degraded_reason: result.degradedReason,
            hits: result.hits.map((hit) => ({
              doc_id: hit.docId,
              title: hit.title,
              excerpt: hit.excerpt,
              visibility: hit.visibility,
              block_id: hit.blockId,
              element_id: hit.elementId,
              frame_id: hit.frameId,
            })),
          }),
        );
      },
    });

    const databaseTools = buildDatabaseTools({
      userId,
      workspaceId,
      ac: this.ac,
      reader: this.reader,
      writer: this.writer,
      models: this.models,
    });

    const tools = [readDocument, docSearch, ...databaseTools.read];

    if (
      accessMode === McpAccessMode.READ_WRITE &&
      (env.dev || env.namespaces.canary || env.selfhosted)
    ) {
      const createDocument = defineTool({
        name: "create_document",
        title: "Create Document",
        description:
          "Create a new document in the workspace with the given title and markdown content. Returns the ID of the created document. This tool not support insert or update database block and image yet.",
        parser: z.object({
          title: z.string().min(1),
          content: z.string(),
          docId: z.string().trim().min(1).optional(),
        }),
        inputSchema: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "The title of the new document",
            },
            content: {
              type: "string",
              description: "The markdown content for the document body",
            },
            docId: {
              type: "string",
              description:
                "Optional document ID returned from a previous incomplete creation error; retries workspace registration idempotently without duplicating document content",
            },
          },
          required: ["title", "content"],
          additionalProperties: false,
        },
        execute: async ({ title, content, docId }, options) => {
          try {
            await this.ac
              .user(userId)
              .workspace(workspaceId)
              .assert("Workspace.CreateDoc");
            const abortedBeforeWrite = abortIfNeeded(options.signal);
            if (abortedBeforeWrite) return abortedBeforeWrite;

            const sanitizedTitle = title.replace(/[\r\n]+/g, " ").trim();
            if (!sanitizedTitle) throw new Error("Title cannot be empty");

            let result: { docId: string };
            if (docId !== undefined) {
              if (!isOrdinaryWorkspaceDoc(workspaceId, docId)) {
                return toolError("Invalid document ID.");
              }
              await this.ac
                .user(userId)
                .workspace(workspaceId)
                .doc(docId)
                .assert("Doc.Update");
              result = await this.writer.recoverDocCreation(
                workspaceId,
                docId,
                sanitizedTitle,
                userId,
              );
            } else {
              const strippedContent = content.replace(
                /^[ \t]{0,3}#\s+[^\n]*#*\s*\n*/,
                "",
              );
              result = await this.writer.createDoc(
                workspaceId,
                sanitizedTitle,
                strippedContent,
                userId,
              );
            }

            return toolText(
              JSON.stringify({
                success: true,
                docId: result.docId,
                message:
                  docId !== undefined
                    ? `Document "${title}" registration completed`
                    : `Document "${title}" created successfully`,
              }),
            );
          } catch (error) {
            if (error instanceof DocCreateIncompleteError) {
              return toolError(
                JSON.stringify({
                  success: false,
                  code: "doc_create_incomplete",
                  retryable: true,
                  docId: error.docId,
                  message: error.message,
                }),
              );
            }
            return toolError(
              `Failed to create document: ${error instanceof Error ? error.message : "Unknown error"}`,
            );
          }
        },
      });

      const updateDocument = defineTool({
        name: "update_document",
        title: "Update Document",
        description:
          "Update an existing document with new markdown content (body only). Uses structural diffing to apply minimal changes, preserving document history and enabling real-time collaboration. This does NOT update the document title. This tool not support insert or update database block and image yet.",
        parser: z.object({
          docId: z.string(),
          content: z.string(),
        }),
        inputSchema: {
          type: "object",
          properties: {
            docId: {
              type: "string",
              description: "The ID of the document to update",
            },
            content: {
              type: "string",
              description:
                "The complete new markdown content for the document body (do NOT include a title H1)",
            },
          },
          required: ["docId", "content"],
          additionalProperties: false,
        },
        execute: async ({ docId, content }, options) => {
          const notFoundError = toolError(`Doc with id ${docId} not found.`);

          const canUpdate = await this.ac
            .user(userId)
            .workspace(workspaceId)
            .doc(docId)
            .can("Doc.Update");
          if (!canUpdate) return notFoundError;
          const abortedBeforeWrite = abortIfNeeded(options.signal);
          if (abortedBeforeWrite) return abortedBeforeWrite;

          try {
            await this.writer.updateDoc(workspaceId, docId, content, userId);
            return toolText(
              JSON.stringify({
                success: true,
                docId,
                message: "Document updated successfully",
              }),
            );
          } catch (error) {
            if (error instanceof NotFoundException) {
              return notFoundError;
            }
            return toolError(
              `Failed to update document: ${error instanceof Error ? error.message : "Unknown error"}`,
            );
          }
        },
      });

      const updateDocumentMeta = defineTool({
        name: "update_document_meta",
        title: "Update Document Metadata",
        description: "Update document metadata (currently title only).",
        parser: z.object({
          docId: z.string(),
          title: z.string().min(1),
        }),
        inputSchema: {
          type: "object",
          properties: {
            docId: {
              type: "string",
              description: "The ID of the document to update",
            },
            title: {
              type: "string",
              description: "The new document title",
            },
          },
          required: ["docId", "title"],
          additionalProperties: false,
        },
        execute: async ({ docId, title }, options) => {
          const notFoundError = toolError(`Doc with id ${docId} not found.`);
          const canUpdate = await this.ac
            .user(userId)
            .workspace(workspaceId)
            .doc(docId)
            .can("Doc.Update");
          if (!canUpdate) return notFoundError;
          const abortedBeforeWrite = abortIfNeeded(options.signal);
          if (abortedBeforeWrite) return abortedBeforeWrite;

          try {
            const sanitizedTitle = title.replace(/[\r\n]+/g, " ").trim();
            if (!sanitizedTitle) throw new Error("Title cannot be empty");

            await this.writer.updateDocMeta(
              workspaceId,
              docId,
              { title: sanitizedTitle },
              userId,
            );

            return toolText(
              JSON.stringify({
                success: true,
                docId,
                message: "Document title updated successfully",
              }),
            );
          } catch (error) {
            if (error instanceof NotFoundException) {
              return notFoundError;
            }
            return toolError(
              `Failed to update document metadata: ${error instanceof Error ? error.message : "Unknown error"}`,
            );
          }
        },
      });

      tools.push(
        createDocument,
        updateDocument,
        updateDocumentMeta,
        ...databaseTools.write,
      );
    }

    return {
      name: `AFFiNE MCP Server for Workspace ${workspaceId}`,
      version: "1.1.0",
      tools,
    };
  }
}
