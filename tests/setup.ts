import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// happy-dom'un Blob'u IndexedDB kopyalamasından geçmez.
globalThis.Blob = NodeBlob as typeof Blob;

afterEach(() => cleanup());
