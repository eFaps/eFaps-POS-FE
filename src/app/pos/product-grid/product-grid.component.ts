import {
  Component,
  OnDestroy,
  OnInit,
  model,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import {
  MatTab,
  MatTabChangeEvent,
  MatTabContent,
  MatTabGroup,
} from "@angular/material/tabs";
import {
  Category,
  CategoryNode,
  Currency,
  Permission,
  Product,
  ProductStatus,
  WorkspaceFlag,
  hasFlag,
} from "@efaps/pos-library";
import { Subscription } from "rxjs";

import { AbstractProductSelector } from "../abstract-product-selector";
import { GridElementComponent } from "./grid-element/grid-element.component";
import { ProductsElementComponent } from "./products-element/products-element.component";

@Component({
  selector: "app-product-grid",
  templateUrl: "./product-grid.component.html",
  styleUrls: ["./product-grid.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTabGroup,
    MatTab,
    MatTabContent,
    GridElementComponent,
    ProductsElementComponent,
  ],
})
export class ProductGridComponent
  extends AbstractProductSelector
  implements OnInit, OnDestroy
{
  categories = signal<CategoryNode[]>([]);
  selectedIndex = model<number>();
  currentCurrency = signal<Currency>(Currency.PEN);
  //size = 'small';
  //size = 'medium' | big;
  size = signal("large");
  showPrices = signal(true);

  currentCategory = signal<CategoryNode | undefined>(undefined);
  products = signal<Product[]>([]);

  private subscription$ = new Subscription();

  constructor() {
    super();
    this.productService.getCategoryTree().subscribe({
      next: (categories) => {
        this.categories.set(categories);
        if (this.categories()[0]) {
          this.currentCategory.set(this.categories()[0]);
          this.loadProducts(this.currentCategory()!.oid);
        }
      },
    });
  }

  override ngOnInit() {
    super.ngOnInit();
    this.workspaceService.currentWorkspace.subscribe({
      next: (workspace) => {
        if (workspace) {
          this.showPrices.set(hasFlag(workspace, WorkspaceFlag.gridShowPrice));
          this.size.set(
            workspace.gridSize ? workspace.gridSize.toLowerCase() : "large",
          );
          if (this.showPrices()) {
            this.subscription$.add(
              this.posService.currentCurrency.subscribe({
                next: (currency) => this.currentCurrency.set(currency),
              }),
            );
          }
          if (this.showInventory && this.workspaceService.getWarehouseOid()) {
            this.inventoryService
              .getInventory(this.workspaceService.getWarehouseOid()!)
              .subscribe((_entries) => {
                this.inventory = _entries;
              });
          }
        }
      },
    });
  }

  ngOnDestroy() {
    this.subscription$.unsubscribe();
  }

  tabChanged(event: MatTabChangeEvent): void {
    this.currentCategory.set(this.categories()[event.index]);
    this.loadProducts(this.currentCategory()!.oid);
  }

  onChildCategorySelected(childCategory: Category) {
    if (childCategory == null) {
      this.loadProducts(this.currentCategory()!.oid);
    } else {
      this.products.set([]);
    }
  }

  loadProducts(categoryOid: string) {
    let stati: [ProductStatus] | undefined = [ProductStatus.ACTIVE];
    if (this.authService.hasPermission(Permission.IGNORE_PRODUCTSTATUS)) {
      stati = undefined;
    }

    this.productService.getProductsByCategory(categoryOid, stati).subscribe({
      next: (products) => this.products.set(products),
    });
  }
}
