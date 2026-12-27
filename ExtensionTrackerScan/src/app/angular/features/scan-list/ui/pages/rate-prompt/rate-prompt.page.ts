import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  output,
} from '@angular/core';
import { RatePromptAnswer } from '../../../../../../core/store-rating/domain/rate-prompt';
import { AnswerRatePromptUseCase } from '../../../../../../core/store-rating/use-cases/answer-rate-prompt.use-case';
import { AskForRatingUseCase } from '../../../../../../core/store-rating/use-cases/ask-for-rating.use-case';
import { STORE_LISTING } from '../../../../../injection-tokens';
import { RatePromptComponent } from '../../organisms/rate-prompt/rate-prompt.component';
import { ScanListStore } from '../scan-list/scan-list.store';

@Component({
  selector: 'app-rate-prompt-page',
  imports: [RatePromptComponent],
  templateUrl: './rate-prompt.page.html',
  styleUrl: './rate-prompt.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatePromptPage implements OnInit {
  private readonly askForRating = inject(AskForRatingUseCase);
  private readonly answerRatePromptUseCase = inject(AnswerRatePromptUseCase);
  private readonly storeListing = inject(STORE_LISTING);
  protected readonly store = inject(ScanListStore);
  readonly closed = output();

  ngOnInit(): void {
    this.askForRating
      .execute()
      .then((request) => this.store.showRatingRequest(request))
      .catch((error: unknown) =>
        console.error('Error asking for a rating:', error),
      );
  }

  protected async answer(answer: RatePromptAnswer): Promise<void> {
    this.store.closeRatePrompt();
    this.closed.emit();
    await this.answerRatePromptUseCase.execute(answer);
    if (answer === 'rate') {
      this.storeListing.openReviews();
    }
  }
}
