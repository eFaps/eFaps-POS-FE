import { Directive, OnInit, inject, input, signal } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import {
  AuthService,
  InventoryEntry,
  InventoryService,
  Item,
  Permission,
  PosService,
  Product,
  ProductIndividual,
  ProductRelationType,
  ProductService,
  ProductType,
  WorkspaceService,
} from "@efaps/pos-library";
import { TranslateService } from "@ngx-translate/core";

import { KeypadService, PosSyncService } from "../services";
import { ConfirmDialogComponent } from "../shared/confirm-dialog/confirm-dialog.component";
import {
  BOMEntry,
  ConfigDialogComponent,
} from "./config-dialog/config-dialog.component";

@Directive()
export abstract class AbstractProductSelector implements OnInit {
  protected authService = inject(AuthService);
  private translate = inject(TranslateService);
  private snackBar = inject(MatSnackBar);
  protected workspaceService = inject(WorkspaceService);
  protected productService = inject(ProductService);
  protected posService = inject(PosService);
  protected inventoryService = inject(InventoryService);
  protected posSyncService = inject(PosSyncService);
  protected keypadService = inject(KeypadService);
  protected dialog = inject(MatDialog);

  ticket: Item[] = [];
  multiplier = 1;
  readonly remarkMode = input(false);

  showInventory = false;
  scanning = false;
  private _inventory = signal<InventoryEntry[]>([]);

  ngOnInit() {
    this.posService.currentTicket.subscribe(
      (_ticket) => (this.ticket = _ticket),
    );
    this.posService.multiplier.subscribe({
      next: (multiplier) => (this.multiplier = multiplier),
    });
    this.showInventory = this.workspaceService.showInventory();
  }

  select(product: Product) {
    if (product.status == "ACTIVE") {
      if (
        !this.showInventory ||
        !this.isStockable(product) ||
        this.hasStock(product)
      ) {
        this.selectInternal(product);
      } else if (this.authService.hasPermission(Permission.OVERWRITE_STOCK)) {
        const msg = "Producto sin stock";
        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
          data: { title: msg },
        });
        dialogRef.afterClosed().subscribe({
          next: (result) => {
            if (result) {
              this.selectInternal(product);
            }
          },
        });
      } else {
        this.snackBar.open("Producto sin stock", "", { duration: 3000 });
      }
    } else if (
      this.authService.hasPermission(Permission.IGNORE_PRODUCTSTATUS)
    ) {
      const msg =
        "Estado del producto: " +
        this.translate.instant("PRODUCTSTATUS." + product.status);
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        data: { title: msg },
      });
      dialogRef.afterClosed().subscribe({
        next: (result) => {
          if (result) {
            this.selectInternal(product);
          }
        },
      });
    } else {
      this.snackBar.open(
        "Producto en estado: " +
          this.translate.instant("PRODUCTSTATUS." + product.status),
        "",
        { duration: 3000 },
      );
    }
  }

  private selectInternal(product: Product) {
    const remarkMode = this.remarkMode();
    if (
      remarkMode ||
      product.indicationSets.some((set) => set.required) ||
      product.bomGroupConfigs.length > 0 ||
      this.isSelectIndividual(product)
    ) {
      this.keypadService.deactivate();
      const dialogRef = this.dialog.open(ConfigDialogComponent, {
        data: {
          product: product,
          remarkMode: remarkMode,
        },
        maxWidth: "100%",
      });

      dialogRef.afterClosed().subscribe({
        next: (selection) => {
          this.keypadService.activate();
          if (selection) {
            this.selectProduct(
              product,
              selection.selectedIndividual,
              selection.remark,
              selection.bomEntries,
            );
          }
        },
        error: () => {
          this.keypadService.activate();
        },
      });
    } else {
      if (
        product.type == ProductType.BATCH ||
        product.type == ProductType.INDIVIDUAL
      ) {
        const standIn = product;
        standIn.relations
          .filter((relation) => {
            return (
              relation.type == ProductRelationType.BATCH ||
              relation.type == ProductRelationType.INDIVIDUAL
            );
          })
          .find((relation) => {
            this.productService
              .getProduct(relation.productOid)
              .subscribe({ next: (prod) => this.selectProduct(prod, standIn) });
          });
      } else {
        this.selectProduct(product);
      }
    }
  }

  private isSelectIndividual(product: Product): boolean {
    return (
      ProductType.STANDART == product.type &&
      (product.individual == ProductIndividual.BATCH ||
        product.individual == ProductIndividual.INDIVIDUAL)
    );
  }

  private selectProduct(
    product: Product,
    standIn?: Product,
    remark?: string | null,
    bomEntries?: BOMEntry[] | null,
  ) {
    const quantity = this.multiplier > 0 ? this.multiplier : 1;
    const idx = this.ticket.length + 1;
    this.ticket.push({
      index: idx,
      product: product,
      standIn: standIn,
      quantity: quantity,
      price: 0,
      remark: remark ? remark : null,
      currency: this.posService.currency,
      exchangeRate: this.posService.exchangeRate,
    });
    if (bomEntries) {
      bomEntries.forEach((bomEntry) => {
        this.ticket.push({
          index: this.ticket.length + 1,
          parentIdx: idx,
          product: bomEntry.product,
          quantity: 1,
          price: 0,
          remark: null,
          currency: this.posService.currency,
          exchangeRate: this.posService.exchangeRate,
          bomOid: bomEntry.oid,
        });
      });
    }
    this.syncTicket();
    this.posSyncService.productSelected();
  }

  syncTicket() {
    this.posService.changeTicket(this.ticket);
  }

  isStockable(product: Product): boolean {
    return ProductService.isStockable(product);
  }

  stock(_product: Product): number {
    if (!this.showInventory) {
      return 0;
    }
    const inventoryEntry = this.inventory.find(
      (entry) => entry.product.oid === _product.oid,
    );
    return inventoryEntry ? inventoryEntry.quantity : 0;
  }

  hasStock(product: Product): boolean {
    return this.stock(product) > 0;
  }

  get inventory(): InventoryEntry[] {
    return this._inventory();
  }

  set inventory(inventory: InventoryEntry[]) {
    this._inventory.set(inventory);
  }
}
