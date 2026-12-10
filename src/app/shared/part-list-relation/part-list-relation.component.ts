import {
  Component,
  Input,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { Product, ProductRelation, ProductService } from "@efaps/pos-library";

@Component({
  selector: "app-part-list-relation",
  templateUrl: "./part-list-relation.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ["./part-list-relation.component.scss"],
})
export class PartListRelationComponent {
  private productService = inject(ProductService);

  _productRelation!: ProductRelation;
  product = signal<Product | undefined>(undefined);

  @Input()
  set productRelation(productRelation: ProductRelation) {
    this._productRelation = productRelation;
    this.evalRelation(this._productRelation);
  }

  get productRelation() {
    return this._productRelation;
  }

  private evalRelation(productRelation: ProductRelation) {
    this.productService
      .getProduct(productRelation.productOid)
      .subscribe((product) => {
        this.product.set(product);
      });
  }
}
