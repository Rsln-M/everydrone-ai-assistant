import fetch from "node-fetch";
import * as dotenv from "dotenv";
import "cheerio";
import { DirectoryLoader } from "langchain/document_loaders/fs/directory";
import { TextLoader } from "langchain/document_loaders/fs/text";
import { PGVectorStore } from "@langchain/community/vectorstores/pgvector";
import { OpenAIEmbeddings } from "@langchain/openai";
import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import {config} from "./config"

// Step 0: Load environment variables
dotenv.config({ path: '.env' });

async function runIngestion() {
  try {
    console.log("Starting ingestion process...");

    // 1. LOAD DOCUMENTS
    // Use DirectoryLoader to load all .md and .mdx files from the specified path.
    console.log(`[1/4] Loading documents from ../docs/ ...`);
    const loader = new DirectoryLoader(
      "../docs/",
      {
        ".md": (path: string) => new TextLoader(path),
        ".mdx": (path: string) => new TextLoader(path),
      },
      true,
    );

    const docs = await loader.load();
    console.log(`Loaded ${docs.length} documents.`);
    if (docs.length === 0) {
      console.warn("No documents found. Check the 'docsPath' configuration.");
      return;
    }

    // 2. SPLIT DOCUMENTS
    // Split documents into smaller chunks for more effective embedding and retrieval.
    console.log("[2/4] Splitting documents into chunks...");
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });

    const chunks = await splitter.splitDocuments(docs);
    console.log(`Split into ${chunks.length} chunks.`);

    // 3. CREATE EMBEDDINGS
    // Initialize OpenAI embeddings model.
    console.log("[3/4] Initializing OpenAI embeddings...");
    const embeddings = new OpenAIEmbeddings({
      modelName: "text-embedding-3-small",
    });
    console.log("Embeddings model initialized.");

    // 4. STORE IN PGVECTOR
    // Connect to PGVector and store the document chunks and their embeddings.
    console.log(`[4/4] Storing chunks in PGVector table '${config.tableName}'...`);
    const pgvectorStore = await PGVectorStore.initialize(embeddings, config);
    await pgvectorStore.addDocuments(chunks);
    console.log("Chunks and embeddings stored successfully!");

    await pgvectorStore.end();
    console.log("Ingestion complete!");

  } catch (error) {
    console.error("An error occurred during ingestion:", error);
  }
}

// Run the ingestion process
runIngestion();