import { CoreFormService } from '../editor/core-form.service';
import { CoreFieldService } from '../config/core-field.service';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FieldWrapper } from '@ngx-formly/core';
import { LAYOUT_ROW_CLASS } from '@ngx-formly/builder';
import {
  DndDraggableDirective,
  DndDragImageRefDirective,
  DndDropzoneDirective,
} from 'ngx-drag-drop';
import { DNDService } from '../editor/dnd.service';
import { EditorField, FieldInfo } from '../model/types';
import { DropAction, FieldDropPosition } from '../editor/types';
import { getDropPosition } from '../editor/drop-position';
import { FormlyFieldHeader } from './formly-field-header';
import { FormlyFieldOverlay } from './formly-field-overlay';

@Component({
  selector: 'core-field-wrapper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DndDraggableDirective,
    DndDragImageRefDirective,
    DndDropzoneDirective,
    FormlyFieldHeader,
    FormlyFieldOverlay,
  ],
  host: {
    class: 'block',
    '[id]': 'fieldInfo.id',
    '[tabindex]': '0',
    '[attr.aria-label]': "'Field ' + fieldLabel",
    '[attr.aria-pressed]': 'isActiveField()',
    '(mouseenter)': 'setMouseEntered()',
    '(mouseleave)': 'setMouseLeft()',
    '(click)': 'onFieldClick($event)',
    '(keydown.enter)': 'onFieldKeydown($event)',
    '(keydown.space)': 'onFieldKeydown($event)',
  },
  styles: `
    .dndDragging core-formly-field-header,
    .dndDragging core-formly-field-overlay {
      display: none;
    }

    [dndDropzone]:has(> .dndDragging),
    .dndDragging [dndDropzone] {
      border-color: transparent;
      transition: none;
    }

    :host(:focus-visible) > div > div > core-formly-field-header,
    core-formly-field-header:focus-within {
      opacity: 1;
      pointer-events: auto;
    }

    @media (hover: none), (pointer: coarse) {
      :host([aria-pressed='true']:focus-within) > div > div > core-formly-field-header {
        opacity: 1;
        pointer-events: auto;
      }
    }
  `,
  template: `
    <div
      dndDropzone
      [class]="'relative rounded-sm border-2 transition-[border-color] ' + borderColor()"
      (dndDragover)="onDragover($event)"
      (dndDragleave)="onDragLeave()"
      (dndDrop)="onDrop()"
    >
      <div
        dndDraggable
        dndDragImageRef
        dndEffectAllowed="move"
        class="h-full min-h-8 w-full"
        [class.cursor-grab]="isDraggable"
        [dndDisableIf]="!isDraggable"
        (dndStart)="onDragStart()"
        (dndEnd)="onDragEnd()"
      >
        <core-formly-field-header
          [field]="field"
          [fieldInfo]="fieldInfo"
          [fieldLabel]="fieldLabel"
          [isMouseInside]="isMouseInside()"
        />

        <div
          class="p-1"
          [class.py-8]="showExpandedDropzone()"
        >
          <ng-template #fieldComponent />
        </div>

        <core-formly-field-overlay
          [canDrop]="canDrop()"
          [hoverPosition]="hoverPosition()"
          [showCenter]="fieldInfo.isParent"
          [showSides]="!fieldInfo.isRoot"
          [style.left.px]="rowIndicator()?.left"
          [style.top.px]="rowIndicator()?.top"
          [style.width.px]="rowIndicator()?.width"
          [style.height.px]="rowIndicator()?.height"
        />
      </div>
    </div>
  `,
})
export class CoreFieldWrapper extends FieldWrapper<EditorField> implements OnInit, OnDestroy {
  formService = inject(CoreFormService);
  fieldService = inject(CoreFieldService);
  // isPreviewMode = inject(CORE_PREVIEW_MODE, { optional: true });
  dndService = inject(DNDService);
  elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  fieldInfo!: FieldInfo;
  isDraggable!: boolean;

  get fieldLabel(): string {
    return this.field.key?.toString() || this.fieldInfo.name;
  }

  readonly isActiveField = computed(() => {
    return this.formService.activeFieldId() === this.fieldInfo.id;
  });
  // Repeater rows share a schema field ID, but each has its own wrapper.
  private readonly mouseInsideWrapper = signal(false);
  readonly isMouseInside = computed(() => {
    return this.mouseInsideWrapper() && this.formService.activeMouseInside() === this.fieldInfo.id;
  });

  readonly borderColor = computed(() => {
    if (this.isActiveField()) {
      return 'border-primary/70';
    }
    if (this.isMouseInside()) {
      return 'border-primary/30';
    }
    return 'border-transparent';
  });

  fieldOptions = this.fieldService.activeFieldCategoryOptions;

  readonly boundingRect = computed(() => {
    this.dndService.activeDragData();
    this.dndService.activeDragOverData();
    return this.elementRef.nativeElement.getBoundingClientRect();
  });

  readonly canDrop = computed(() => {
    const activeDragData = this.dndService.activeDragData();
    const position = this.hoverPosition();
    if (!activeDragData || !position) return false;
    return this.formService.canDropField(
      activeDragData.action === DropAction.MOVE ? activeDragData.fieldId : undefined,
      this.fieldInfo.id,
      position,
    );
  });

  readonly showExpandedDropzone = computed(() => {
    const activeDragData = this.dndService.activeDragData();
    if (!activeDragData) return false;

    return (
      this.fieldInfo.isParent &&
      !this.fieldInfo.isRoot &&
      !(
        activeDragData.action === DropAction.MOVE &&
        this.fieldInfo.idPath.includes(activeDragData.fieldId)
      ) &&
      !(!!this.field.fieldGroup?.length || Object.keys(this.field.fieldArray ?? {}).length)
    );
  });

  readonly hoverPosition = computed<FieldDropPosition | null>(() => {
    const activeDragOverData = this.dndService.activeDragOverData();
    if (!activeDragOverData || activeDragOverData.fieldId !== this.fieldInfo.id) {
      return null;
    }

    if (this.fieldInfo.isRoot) return 'center';
    return getDropPosition(
      activeDragOverData.clientX,
      activeDragOverData.clientY,
      this.boundingRect(),
      !!this.fieldInfo.isParent,
    );
  });

  readonly rowIndicator = computed(() => {
    const position = this.hoverPosition();
    if (position !== 'top' && position !== 'bottom') return null;
    const element = this.elementRef.nativeElement;
    const row = element.closest(`.${LAYOUT_ROW_CLASS}`);
    if (!row) return null;
    const bounds = element.getBoundingClientRect();
    const rowBounds = row.getBoundingClientRect();
    return {
      left: rowBounds.left - bounds.left,
      top: rowBounds.top - bounds.top,
      width: rowBounds.width,
      height: rowBounds.height,
    };
  });

  ngOnInit(): void {
    this.fieldInfo = this.formService.getField(this.field._info.id)!._info;
    this.isDraggable = !this.fieldInfo.isRoot;
  }

  ngOnDestroy(): void {
    this.setMouseLeft();
  }

  onDragStart() {
    this.dndService.setActiveDragData({
      action: DropAction.MOVE,
      fieldType: this.field.type as string,
      fieldId: this.fieldInfo.id,
      index: this.formService.getFieldIndex(this.fieldInfo.id),
    });
  }

  onDragover(event: DragEvent) {
    this.dndService.setActiveDragOverData({
      fieldId: this.fieldInfo.id,
      clientX: event.clientX,
      clientY: event.clientY,
    });
    event.preventDefault();
  }

  onDrop() {
    const dragData = this.dndService.activeDragData();
    if (!dragData || !this.canDrop()) {
      return;
    }

    const position = this.hoverPosition();
    if (!position) return;
    this.formService.dropField(
      this.fieldInfo.id,
      position,
      dragData.action === DropAction.COPY
        ? { fieldType: dragData.fieldType, preset: dragData.preset }
        : { fieldId: dragData.fieldId },
    );
    this.onDragEnd();
  }

  onDragLeave() {
    if (this.dndService.activeDragOverData()?.fieldId === this.fieldInfo.id) {
      this.dndService.setActiveDragOverData(null);
    }
  }

  onDragEnd() {
    this.dndService.setActiveDragData(null);
    this.dndService.setActiveDragOverData(null);
  }

  setActiveField() {
    this.formService.setActiveField(this.fieldInfo.id);
  }

  onFieldClick(event: MouseEvent) {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const nearestWrapper = target.closest('core-field-wrapper');
    if (nearestWrapper !== event.currentTarget) {
      return;
    }

    this.setActiveField();
  }

  onFieldKeydown(event: Event) {
    if (
      event.defaultPrevented ||
      this.elementRef.nativeElement.ownerDocument.activeElement !== this.elementRef.nativeElement
    ) {
      return;
    }

    event.preventDefault();
    this.setActiveField();
  }

  setMouseEntered() {
    this.mouseInsideWrapper.set(true);
    this.formService.setMouseEnteredField(this.fieldInfo.id);
  }

  setMouseLeft() {
    if (!this.mouseInsideWrapper()) return;
    this.mouseInsideWrapper.set(false);
    this.formService.setMouseLeftField(this.fieldInfo.id);
  }
}
