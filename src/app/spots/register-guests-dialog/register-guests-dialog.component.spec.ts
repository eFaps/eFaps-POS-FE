import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RegisterGuestsDialogComponent } from "./register-guests-dialog.component";

describe("RegisterGuestsDialogComponent", () => {
  let component: RegisterGuestsDialogComponent;
  let fixture: ComponentFixture<RegisterGuestsDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterGuestsDialogComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterGuestsDialogComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
