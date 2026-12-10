import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import {
  Product,
  ProductRelation,
  ProductRelationType,
  ProductService,
} from "@efaps/pos-library";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { PartListRelationComponent } from "./part-list-relation.component";

function relation(productOid: string, quantity: number): ProductRelation {
  return {
    type: ProductRelationType.SALESBOM,
    label: "",
    productOid,
    quantity,
  };
}

function product(oid: string, description: string): Product {
  return { oid, description } as Product;
}

const products: Record<string, Product> = {
  "P-1": product("P-1", "Coca Cola"),
  "P-2": product("P-2", "Papas fritas"),
};

describe("PartListRelationComponent", () => {
  let component: PartListRelationComponent;
  let fixture: ComponentFixture<PartListRelationComponent>;
  let productService: { getProduct: Mock };

  async function setup(productRelation: ProductRelation) {
    productService = {
      getProduct: vi.fn((oid: string) => of(products[oid])),
    };
    TestBed.configureTestingModule({
      imports: [PartListRelationComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: ProductService, useValue: productService },
      ],
    });
    fixture = TestBed.createComponent(PartListRelationComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput("productRelation", productRelation);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function text(): string {
    return (
      (fixture.nativeElement as HTMLElement)
        .querySelector(".partlist-product")
        ?.textContent?.trim() ?? ""
    );
  }

  describe("with a relation", () => {
    beforeEach(() => setup(relation("P-1", 2)));

    it("should create", () => {
      expect(component).toBeTruthy();
    });

    it("should load the product of the relation", () => {
      expect(productService.getProduct).toHaveBeenCalledExactlyOnceWith("P-1");
      expect(component.product()).toEqual(products["P-1"]);
      expect(component.productRelation).toEqual(relation("P-1", 2));
    });

    it("should render quantity and product description", () => {
      expect(text()).toBe("2 x Coca Cola");
    });

    it("should reload the product when the relation changes", async () => {
      fixture.componentRef.setInput("productRelation", relation("P-2", 3));
      fixture.detectChanges();
      await fixture.whenStable();
      expect(productService.getProduct).toHaveBeenLastCalledWith("P-2");
      expect(text()).toBe("3 x Papas fritas");
    });
  });
});
