import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { FormBuilder, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import { MatRadioButton, MatRadioGroup } from "@angular/material/radio";
import {
  Card,
  Currency,
  Payment,
  PaymentType,
  WorkspaceService,
} from "@efaps/pos-library";

import { PaymentForm } from "../payment-form";
import { AmountComponent } from "@app/payment/amount/amount.component";

@Component({
  selector: "app-card",
  templateUrl: "./card.component.html",
  styleUrls: ["./card.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatRadioGroup,
    MatRadioButton,
    AmountComponent,
  ],
})
export class CardComponent extends PaymentForm {
  private workspaceService = inject(WorkspaceService);
  private fb = inject(FormBuilder);

  public paymentForm: FormGroup;

  cards = signal<Card[]>([]);

  constructor() {
    super();
    this.paymentForm = this.fb.group({
      card: [],
    });
  }

  override ngOnInit() {
    super.ngOnInit();

    this.workspaceService.currentWorkspace.subscribe((workspace) => {
      if (workspace) {
        this.cards.set(workspace.cards);
      }
      this.paymentForm!.patchValue({ card: this.cards()[0] });
    });
  }

  getPayment(): Payment {
    return {
      type: PaymentType.CARD,
      amount: 0,
      currency: Currency.PEN,
      exchangeRate: 0,
      cardTypeId: this.paymentForm!.value.card.cardTypeId,
      cardLabel: this.paymentForm!.value.card.label,
    };
  }
}
