import { LibraryChangesPort } from '../service/library-changes.port';

export class InMemoryLibraryChanges implements LibraryChangesPort {
  private readonly reactions = new Set<() => void>();

  onChange(react: () => void): () => void {
    this.reactions.add(react);
    return () => this.reactions.delete(react);
  }

  announce(): void {
    this.reactions.forEach((react) => react());
  }
}
