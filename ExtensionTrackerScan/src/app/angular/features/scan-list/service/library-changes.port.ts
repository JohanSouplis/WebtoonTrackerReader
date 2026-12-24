export interface LibraryChangesPort {
  onChange(react: () => void): () => void;
}
