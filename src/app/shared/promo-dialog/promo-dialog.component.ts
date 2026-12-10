import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from "@angular/material/dialog";
import { MatListModule } from "@angular/material/list";
import { PromoInfo, Promotion, PromotionService } from "@efaps/pos-library";

@Component({
  selector: "app-promo-dialog",
  imports: [MatDialogModule, MatListModule],
  templateUrl: "./promo-dialog.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: "./promo-dialog.component.scss",
})
export class PromoDialogComponent {
  private promotionService = inject(PromotionService);
  dialogRef = inject<MatDialogRef<PromoDialogComponent>>(MatDialogRef);
  data = inject<{
    promoInfo: PromoInfo;
    selectedDetail: number | undefined;
  }>(MAT_DIALOG_DATA);

  promoInfo: PromoInfo;
  selectedDetail: number | undefined;
  detailPromotions = signal<Promotion[]>([]);
  docPromotions = signal<Promotion[]>([]);

  constructor() {
    const data = this.data;

    this.promoInfo = data.promoInfo;
    this.selectedDetail = data.selectedDetail;
    this.loadPromotions();
  }

  private loadPromotions() {
    if (
      this.selectedDetail != null &&
      this.promoInfo.details.length > this.selectedDetail
    ) {
      const promotionOid =
        this.promoInfo.details[this.selectedDetail].promotionOid;
      this.promotionService.getPromotion(promotionOid).subscribe({
        next: (promotion) => {
          this.detailPromotions.update((current) => [...current, promotion]);
        },
      });
    } else {
      this.promoInfo.promotionOids.forEach((oid) => {
        this.promotionService.getPromotion(oid).subscribe({
          next: (promotion) => {
            this.docPromotions.update((current) => [...current, promotion]);
          },
        });
      });
      this.promoInfo.details.forEach((detail) => {
        this.promotionService.getPromotion(detail.promotionOid).subscribe({
          next: (promotion) => {
            this.detailPromotions.update((current) => [...current, promotion]);
          },
        });
      });
    }
  }
  get title(): string {
    return this.detailPromotions()
      .map((promo) => promo.name)
      .join(",");
  }
}
