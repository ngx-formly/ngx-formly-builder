import {
  ChangeDetectionStrategy,
  Component,
  inject,
  NgZone,
  OnChanges,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormlyConfig, FormlyField, FormlyForm, FormlyFormBuilder } from '@ngx-formly/core';
import { FormlyFieldTemplates } from './formly.template';

@Component({
  selector: 'core-formly-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [FormlyFormBuilder, FormlyFieldTemplates],
  imports: [FormlyField],
  template: `
    @if (formError()) {
      <div
        role="alert"
        class="core-message"
        severity="error"
      >
        <i class="material-symbols-outlined">error</i>

        {{ formError() }}
      </div>
    } @else {
      <formly-field [field]="field" />
    }
  `,
})
export class CoreFormlyForm extends FormlyForm implements OnChanges {
  readonly formError = signal('');

  // Passes the local FormlyFieldTemplates, because ngx-formly does not export its own.
  constructor() {
    super(
      inject(FormlyFormBuilder),
      inject(FormlyConfig),
      inject(NgZone),
      inject(FormlyFieldTemplates),
    );
  }

  override ngOnChanges(changes: SimpleChanges): void {
    try {
      super.ngOnChanges(changes);
      this.formError.set('');
    } catch (e) {
      this.field.fieldGroup = [];

      const error = e as Error;
      this.formError.set(`Build Error: ${error.message}`);
      console.error(error);
    }
  }
}
