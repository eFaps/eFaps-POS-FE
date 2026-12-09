import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatDialogModule } from "@angular/material/dialog";
import { MatPaginatorModule } from "@angular/material/paginator";
import { MatSortModule } from "@angular/material/sort";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { Router } from "@angular/router";
import { PageRequest, StocktakingService } from "@efaps/pos-library";
import { Observable } from "rxjs";
import { beforeEach, describe, expect, it } from "vitest";

import { StocktakingEntryTableComponent } from "./stocktaking-entry-table.component";

class RouterStub {
  currentNavigation() {
    return {
      extras: {
        state: {},
      },
    };
  }
}

class StocktakingServiceStub {
  getEntries(_id: string, _pageable?: PageRequest) {
    return new Observable((observer) => {
      observer.next({
        content: [],
      });
    });
  }
}

describe("StocktakingEntryTableComponent", () => {
  let component: StocktakingEntryTableComponent;
  let fixture: ComponentFixture<StocktakingEntryTableComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        MatPaginatorModule,
        NoopAnimationsModule,
        MatSortModule,
        MatDialogModule,
        StocktakingEntryTableComponent,
      ],
      providers: [
        provideZonelessChangeDetection(),
        { provide: StocktakingService, useClass: StocktakingServiceStub },
        { provide: Router, useClass: RouterStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StocktakingEntryTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
