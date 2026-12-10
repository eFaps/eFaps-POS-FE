import { NgClass } from "@angular/common";
import {
  Component,
  Input,
  input,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatBadge } from "@angular/material/badge";
import {
  MatCard,
  MatCardContent,
  MatCardHeader,
  MatCardImage,
  MatCardTitle,
} from "@angular/material/card";
import {
  Currency,
  InventoryEntry,
  PosLibraryModule,
  Product,
} from "@efaps/pos-library";
import { TranslatePipe } from "@ngx-translate/core";

import { AbstractProductSelector } from "../../abstract-product-selector";

@Component({
  selector: "app-products-element",
  templateUrl: "./products-element.component.html",
  styleUrls: ["./products-element.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    MatCard,
    MatCardHeader,
    MatCardTitle,
    MatBadge,
    MatCardImage,
    MatCardContent,
    PosLibraryModule,
    TranslatePipe,
  ],
})
export class ProductsElementComponent extends AbstractProductSelector {
  readonly products = input<Product[]>([]);
  readonly currency = input<Currency>(Currency.PEN);

  //size = 'small';
  //size = 'medium' | big;
  readonly size = input("large");
  readonly showPrices = input(true);
  @Input() override showInventory = false;

  override get inventory(): InventoryEntry[] {
    return super.inventory;
  }

  @Input()
  override set inventory(inventory: InventoryEntry[]) {
    super.inventory = inventory;
  }
}
