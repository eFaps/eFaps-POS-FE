import {
  Component,
  computed,
  inject,
  ChangeDetectionStrategy,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { MatButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatList, MatListItem } from "@angular/material/list";
import {
  Currency,
  PosLibraryModule,
  PosService,
  PromoInfo,
} from "@efaps/pos-library";
import { TranslatePipe } from "@ngx-translate/core";
import { map } from "rxjs";

import { PromoDialogComponent } from "@shared//promo-dialog/promo-dialog.component";

@Component({
  selector: "app-totals",
  templateUrl: "./totals.component.html",
  styleUrls: ["./totals.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatList, MatListItem, MatButton, PosLibraryModule, TranslatePipe],
})
export class TotalsComponent {
  private dialog = inject(MatDialog);
  private posService = inject(PosService);

  net = toSignal(this.posService.currentNetTotal, { initialValue: 0 });
  taxesEntries = toSignal(
    this.posService.currentTaxes.pipe(
      map((taxes) => Array.from(taxes.entries())),
    ),
    { initialValue: [] as [string, number][] },
  );
  cross = toSignal(this.posService.currentCrossTotal, { initialValue: 0 });
  payableAmount = toSignal(this.posService.currentPayableAmount, {
    initialValue: 0,
  });
  currentCurrency = toSignal(this.posService.currentCurrency, {
    initialValue: Currency.PEN,
  });
  promoInfo = computed<PromoInfo | null>(() => this.posService.promotionInfo());
  totalDiscount = computed(() => this.promoInfo()?.crossTotalDiscount ?? 0);

  showPromoInfo() {
    this.dialog.open(PromoDialogComponent, {
      data: { promoInfo: this.promoInfo() },
    });
  }
}
