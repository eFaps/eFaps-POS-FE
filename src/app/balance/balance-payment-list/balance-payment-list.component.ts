import {
  Component,
  Input,
  ChangeDetectionStrategy,
  inject,
  signal,
} from "@angular/core";
import { MatList, MatListItem } from "@angular/material/list";
import { GUESTS_ACTIVATE } from "@app/util/keys";
import {
  BalanceSummary,
  CashEntry,
  ConfigService,
  MoneyAmount,
  PaymentInfo,
  PaymentType,
  PosLibraryModule,
} from "@efaps/pos-library";
import { TranslatePipe } from "@ngx-translate/core";

@Component({
  selector: "app-balance-payment-list",
  templateUrl: "./balance-payment-list.component.html",
  styleUrls: ["./balance-payment-list.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatList, MatListItem, PosLibraryModule, TranslatePipe],
})
export class BalancePaymentListComponent {
  private configService = inject(ConfigService);
  registerGuests = signal<boolean>(false);
  guests = 0;
  PaymentType = PaymentType;
  payments: PaymentInfo[] = [];
  crossTotals: MoneyAmount[] = [];
  cashEntries: CashEntry[] = [];

  @Input()
  set summary(summary: BalanceSummary) {
    this.payments = [];
    if (summary) {
      summary.detail.paymentInfos.forEach((paymentInfo) => {
        this.payments.push(paymentInfo);
      });
      this.crossTotals = summary.detail.crossTotals;
    }
    this.cashEntries = summary.cashEntries;
    this.guests = summary.guests ? summary.guests : 0;

     this.configService
          .getSystemConfig<boolean>(GUESTS_ACTIVATE)
          .subscribe({
            next: (value) => {
              this.registerGuests.set(value);
            },
          });
  }
}
