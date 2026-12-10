import {
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  input,
  OnInit,
  output,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatButton, MatIconButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatSnackBar } from "@angular/material/snack-bar";
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatRow,
  MatRowDef,
  MatTable,
  MatTableDataSource,
} from "@angular/material/table";
import {
  Currency,
  isChildItem,
  Item,
  PosLibraryModule,
  PosService,
  PromoInfo,
} from "@efaps/pos-library";
import { Decimal } from "decimal.js";

import { PartListRelationComponent } from "../../shared/part-list-relation/part-list-relation.component";
import { PromoDialogComponent } from "@shared//promo-dialog/promo-dialog.component";

@Component({
  selector: "app-ticket",
  templateUrl: "./ticket.component.html",
  styleUrls: ["./ticket.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatIconButton,
    MatIcon,
    MatButton,
    PartListRelationComponent,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    PosLibraryModule,
  ],
})
export class TicketComponent implements OnInit {
  private posService = inject(PosService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private changeDetectorRef = inject(ChangeDetectorRef);

  private readonly columns = [
    "quantity",
    "childQuantity",
    "productDesc",
    "unitPrice",
    "discount",
    "price",
    "modify",
  ];
  dataSource = new MatTableDataSource<Item>();
  currentCurrency = signal<Currency>(Currency.PEN);
  multiplier = signal(0);
  promoInfo = computed<PromoInfo | null>(() => this.posService.promotionInfo());
  displayedColumns = computed(() =>
    this.promoInfo() != null
      ? this.columns
      : this.columns.filter((name) => name != "discount"),
  );

  readonly isBarcode = input<boolean>(false);
  readonly multiplierClick = output<any>();

  ngOnInit() {
    this.posService.currentTicket.subscribe((data) => {
      this.dataSource.data = data;
      // items may have changed in place, e.g. a quantity
      this.changeDetectorRef.markForCheck();
    });
    this.posService.currentCurrency.subscribe((data) =>
      this.currentCurrency.set(data),
    );
    this.posService.multiplier.subscribe({
      next: (multiplier) => this.multiplier.set(multiplier),
    });
  }

  add(item: Item) {
    if (!this.isBarcode()) {
      item.quantity = new Decimal(item.quantity)
        .plus(this.getQuantity())
        .toNumber();
      this.dataSource.data
        .filter((entry) => entry.parentIdx == item.index)
        .forEach((childItem) => {
          childItem.quantity = new Decimal(childItem.quantity)
            .plus(this.getQuantity())
            .toNumber();
        });

      this.syncTicket();
      // TODO: The 'emit' function requires a mandatory any argument
      this.multiplierClick.emit(undefined);
    }
  }

  subtract(item: Item) {
    if (!this.isBarcode()) {
      item.quantity = new Decimal(item.quantity)
        .minus(this.getQuantity())
        .toNumber();
      if (item.quantity < 1) {
        const ticket = this.dataSource.data;
        if (ticket.includes(item)) {
          const index = ticket.indexOf(item);
          if (index > -1) {
            ticket[ticket.indexOf(item)].quantity = 1;
            ticket.splice(index, 1);
          }
        }
        const childItems = ticket.filter(
          (entry) => entry.parentIdx == item.index,
        );
        childItems.forEach((childItem) => {
          const index = ticket.indexOf(childItem);
          if (index > -1) {
            ticket[ticket.indexOf(childItem)].quantity = 1;
            ticket.splice(index, 1);
          }
        });
      } else {
        this.dataSource.data
          .filter((entry) => entry.parentIdx == item.index)
          .forEach((childItem) => {
            childItem.quantity = new Decimal(childItem.quantity)
              .minus(this.getQuantity())
              .toNumber();
          });
      }
      let currentId = 1;
      let currentParent = 1;
      this.dataSource.data.forEach((entry) => {
        entry.index = currentId;
        if (entry.parentIdx) {
          entry.parentIdx = currentParent;
        } else {
          currentParent = currentId;
        }
        currentId++;
      });
      this.syncTicket();
      // TODO: The 'emit' function requires a mandatory any argument
      this.multiplierClick.emit(undefined);
    }
  }

  syncTicket() {
    this.posService.changeTicket(this.dataSource.data);
  }

  private getQuantity(): Decimal {
    return new Decimal(this.multiplier() > 0 ? this.multiplier() : 1);
  }

  showRemark(remark: string) {
    this.snackBar.open(remark, undefined, { duration: 3000 });
  }

  isChild(item: Item) {
    return isChildItem(item);
  }

  getDiscount(index: number): number {
    const promoInfo = this.promoInfo();
    if (promoInfo != null && promoInfo.details.length > index) {
      return promoInfo.details[index].crossUnitDiscount;
    }
    return 0;
  }

  showPromoInfo(index: number) {
    this.dialog.open(PromoDialogComponent, {
      data: {
        promoInfo: this.promoInfo(),
        selectedDetail: index,
      },
    });
  }
}
