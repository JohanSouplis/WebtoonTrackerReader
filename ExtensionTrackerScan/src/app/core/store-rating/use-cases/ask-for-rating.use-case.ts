import {
  askForRating,
  ratePromptOf,
  RatingRequest,
} from '../domain/rate-prompt';
import { ClockPort } from '../../platform/ports/clock.port';
import { RatePromptRepository } from '../ports/rate-prompt-repository.port';
import { TrackedScansPort } from '../../library/ports/tracked-scans.port';

export class AskForRatingUseCase {
  constructor(
    private readonly ratePromptRepository: RatePromptRepository,
    private readonly trackedScans: TrackedScansPort,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<RatingRequest> {
    const now = this.clock.now();
    const { request, prompt } = askForRating(
      ratePromptOf(await this.ratePromptRepository.load(), now),
      (await this.trackedScans.load()).snapshot().length,
      now,
    );
    await this.ratePromptRepository.save(prompt);
    return request;
  }
}
