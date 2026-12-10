import {
  Component,
  Input,
  inject,
  input,
  output,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatIcon } from "@angular/material/icon";
import {
  MatTab,
  MatTabChangeEvent,
  MatTabGroup,
  MatTabLabel,
} from "@angular/material/tabs";
import {
  Category,
  CategoryNode,
  Currency,
  InventoryEntry,
  Product,
  ProductService,
} from "@efaps/pos-library";

import { ProductsElementComponent } from "../products-element/products-element.component";

const placeHolder: CategoryNode = {
  oid: "",
  name: "PLACEHOLDER",
  children: [],
};

@Component({
  selector: "app-grid-element",
  templateUrl: "./grid-element.component.html",
  styleUrls: ["./grid-element.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTabGroup,
    MatTab,
    MatTabLabel,
    MatIcon,
    ProductsElementComponent,
  ],
})
export class GridElementComponent {
  private productService = inject(ProductService);

  _categories: CategoryNode[] = [];

  readonly categorySelected = output<CategoryNode>();
  readonly currency = input<Currency>(Currency.PEN);
  readonly remarkMode = input(false);
  readonly showInventory = input(false);
  readonly size = input("large");
  readonly showPrices = input(true);
  readonly inventory = input<InventoryEntry[]>([]);

  selectedTabIndex = 0;
  currentCategory!: CategoryNode;
  products = signal<Product[]>([]);

  tabChanged(event: MatTabChangeEvent) {
    const category = this._categories[event.index];
    this.categorySelected.emit(category);
    this.currentCategory = this.categories[event.index];
    if (this.currentCategory) {
      this.productService
        .getProductsByCategory(this.currentCategory.oid)
        .subscribe({
          next: (products) => this.products.set(products),
        });
    } else {
      this.products.set([]);
    }
  }

  @Input()
  set categories(categories: CategoryNode[]) {
    placeHolder.oid = categories[0].parentOid!;
    this._categories = [placeHolder].concat(categories);
    this.selectedTabIndex = 0;
  }

  get categories() {
    return this._categories;
  }

  onChildCategorySelected(childCategory: Category) {
    if (childCategory == null) {
      this.productService
        .getProductsByCategory(this.currentCategory.oid)
        .subscribe({
          next: (products) => this.products.set(products),
        });
    } else {
      this.products.set([]);
    }
  }
}
