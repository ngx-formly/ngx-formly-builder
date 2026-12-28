import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { StyleValueList, StyleValues } from '@ngx-formly/builder';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CoreFieldService } from '../../config/core-field.service';
import { CoreFormService } from '../../editor/core-form.service';
import { PropertyChangeType } from '../../properties/types';
import { modifyPropertyTarget } from '../../properties/utils';
import { tailwindConfig } from './config/tailwind';
import { applyStyleValues } from './style-values';
import { StylingOption } from './styling-option';
import { ClassType, CORE_STYLES_CONFIG, StylesConfig } from './types';

describe('StylingOption', () => {
  const activeField = signal<{ className?: string | null; fieldGroupClassName?: string | null }>({
    className: '',
    fieldGroupClassName: '',
  });
  const width = tailwindConfig.className[1].options[1];
  const system = tailwindConfig.fieldGroupClassName[0].options[0];
  let component: StylingOption;
  let fixture: ComponentFixture<StylingOption>;
  let config: StylesConfig;
  const changed = vi.fn();

  beforeEach(() => {
    changed.mockReset();
    activeField.set({ className: '', fieldGroupClassName: '' });
    config = { ...tailwindConfig, className: [...tailwindConfig.className] };
    TestBed.overrideComponent(StylingOption, { set: { imports: [], template: '' } });
    TestBed.configureTestingModule({
      imports: [StylingOption],
      providers: [
        { provide: CoreFormService, useValue: { activeField, styles: signal(config) } },
        {
          provide: CoreFieldService,
          useValue: {
            classNamePath: ['className'],
            fieldGroupClassNamePath: ['fieldGroupClassName'],
          },
        },
        { provide: CORE_STYLES_CONFIG, useValue: config },
      ],
    });
    fixture = TestBed.createComponent(StylingOption);
    fixture.componentRef.setInput('option', width);
    fixture.componentRef.setInput('breakpoint', tailwindConfig.breakpoints[0]);
    fixture.componentRef.setInput('classType', ClassType.CLASS_NAME);
    component = fixture.componentInstance;
    component.fieldChange.subscribe((change) => {
      changed(change);
      activeField.update((field) => modifyPropertyTarget(field, change));
    });
  });

  it('uses display labels while storing only the configured class token', () => {
    fixture.componentRef.setInput('option', {
      ...width,
      variants: ['48', 'auto'],
      variantLabels: { '48': 'Comfortable' },
    });
    expect(component.variantOptions()).toEqual([
      { value: '48', label: 'Comfortable' },
      { value: 'auto', label: 'auto' },
    ]);
    component.selectVariant('48');
    expect(activeField().className).toBe('w-48');
    expect(component.selectedVariant()).toBe('48');
    component.selectVariant('Comfortable');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('only uses labels supplied by the catalogue for prototype names', () => {
    fixture.componentRef.setInput('option', {
      ...width,
      variants: ['constructor', 'toString', '__proto__'],
      variantLabels: { toString: 'Custom' },
    });
    expect(component.variantOptions()).toEqual([
      { value: 'constructor', label: 'constructor' },
      { value: 'toString', label: 'Custom' },
      { value: '__proto__', label: '__proto__' },
    ]);
  });

  function configureOption(classType: ClassType, list: StyleValueList, values: StyleValues) {
    const styles = applyStyleValues(config, values);
    (TestBed.inject(CoreFormService).styles as WritableSignal<StylesConfig>).set(styles);
    const option = styles[classType]
      .flatMap((category) => category.options)
      .find((option) => option.valueList === list)!;
    fixture.componentRef.setInput('classType', classType);
    fixture.componentRef.setInput('option', option);
  }

  describe('with a value list', () => {
    beforeEach(() =>
      configureOption(ClassType.CLASS_NAME, 'margin', {
        margin: [{ value: 'm-7', label: 'Custom' }],
      }),
    );

    it('adds, shows and clears a list value', () => {
      expect(component.variantOptions()).toEqual([{ value: 'm-7', label: 'Custom' }]);
      component.selectVariant('m-7');
      expect(activeField().className).toBe('m-7');
      expect(component.selectedVariant()).toBe('m-7');

      component['clear']();
      expect(activeField()).not.toHaveProperty('className');
    });

    it('replaces a value no longer in the list and keeps other options and breakpoints', () => {
      activeField.set({ className: 'm-4 mx-4 sm:m-4 custom', fieldGroupClassName: '' });
      expect(component.selectedVariant()).toBeUndefined();

      component.selectVariant('m-7');
      expect(activeField().className).toBe('mx-4 sm:m-4 custom m-7');
    });

    it('offers custom classes and adds the breakpoint before them', () => {
      fixture.componentRef.setInput('option', {
        name: 'Height',
        valueList: 'height',
        classPrefix: 'h',
        hasBreakpoints: true,
        variants: ['h-13', 'my-height-lg'],
      });
      activeField.set({ className: 'h-4 my-height-lg', fieldGroupClassName: '' });
      expect(component.selectedVariant()).toBe('my-height-lg');

      fixture.componentRef.setInput('breakpoint', tailwindConfig.breakpoints[1]);
      component.selectVariant('h-13');
      expect(activeField().className).toBe('h-4 my-height-lg sm:h-13');

      fixture.componentRef.setInput('breakpoint', tailwindConfig.breakpoints[0]);
      component.selectVariant('h-13');
      expect(activeField().className).toBe('sm:h-13 h-13');
    });
  });

  it("keeps a picked class of another list that starts with this option's prefix", () => {
    configureOption(ClassType.CLASS_NAME, 'marginY', { height: [{ value: 'my-tall' }] });
    activeField.set({ className: 'my-tall', fieldGroupClassName: '' });

    component.selectVariant('4');
    expect(activeField().className).toBe('my-tall my-4');
  });

  it('replaces a stale Self class even when Children offers it', () => {
    configureOption(ClassType.CLASS_NAME, 'marginY', {
      marginY: [{ value: 'my-8' }],
      padding: [{ value: 'my-4' }],
    });
    activeField.set({ className: 'my-4 sm:my-4', fieldGroupClassName: 'my-4' });

    component.selectVariant('my-8');
    expect(activeField()).toEqual({ className: 'sm:my-4 my-8', fieldGroupClassName: 'my-4' });
  });

  it('protects the Gap class only at the default breakpoint', () => {
    configureOption(ClassType.FIELD_GROUP_CLASS_NAME, 'padding', {
      gap: [{ value: 'p-4' }],
      padding: [{ value: 'p-8' }],
    });
    activeField.set({ fieldGroupClassName: 'p-4 sm:p-4' });
    fixture.componentRef.setInput('breakpoint', tailwindConfig.breakpoints[1]);
    component.selectVariant('p-8');
    expect(activeField().fieldGroupClassName).toBe('p-4 sm:p-8');

    fixture.componentRef.setInput('breakpoint', tailwindConfig.breakpoints[0]);
    component.selectVariant('p-8');
    expect(activeField().fieldGroupClassName).toBe('p-4 sm:p-8 p-8');
  });

  it('replaces SM padding with a padded prefix without removing a default Gap class', () => {
    const [base, sm] = config.breakpoints;
    config.breakpoints = [base, { ...sm, value: ' sm-' }];
    configureOption(ClassType.FIELD_GROUP_CLASS_NAME, 'padding', {
      gap: [{ value: 'sm-p-4' }],
      padding: [{ value: 'p-8' }, { value: 'p-12' }],
    });
    activeField.set({ fieldGroupClassName: 'grid sm-p-4 sm-p-8' });
    fixture.componentRef.setInput('breakpoint', config.breakpoints[1]);

    expect(component.selectedVariant()).toBe('p-8');
    component.selectVariant('p-12');
    expect(activeField().fieldGroupClassName).toBe('grid sm-p-4 sm-p-12');
    expect(component.selectedVariant()).toBe('p-12');
  });

  it.each([
    { owner: 'Gap', values: { gap: [{ value: 'sm-p-4' }], padding: [{ value: 'p-8' }] } },
    { owner: 'Padding', values: { padding: [{ value: 'sm-p-4' }, { value: 'p-8' }] } },
  ])('keeps a default $owner class that looks like stale SM padding', ({ values }) => {
    const [base, sm] = config.breakpoints;
    config.breakpoints = [base, { ...sm, value: 'sm-' }];
    configureOption(ClassType.FIELD_GROUP_CLASS_NAME, 'padding', values);
    activeField.set({ fieldGroupClassName: 'grid sm-p-4 sm-p-2' });
    fixture.componentRef.setInput('breakpoint', config.breakpoints[1]);

    component.selectVariant('p-8');
    expect(activeField().fieldGroupClassName).toBe('grid sm-p-4 sm-p-8');
  });

  it('keeps the grid layout and responsive dependencies when changing Gap', () => {
    configureOption(ClassType.FIELD_GROUP_CLASS_NAME, 'gap', {
      gap: [{ value: 'gap-4' }, { value: 'custom-gap' }],
    });
    activeField.set({ fieldGroupClassName: 'grid grid-cols-2 md:grid-rows-3 gap-4' });

    component.selectVariant('custom-gap');
    expect(activeField().fieldGroupClassName).toBe('grid grid-cols-2 md:grid-rows-3 custom-gap');
  });

  it('clears only the selected option, preserving custom and responsive classes', () => {
    activeField.set({ className: 'w-4 w-8 mt-2 sm:w-4 custom', fieldGroupClassName: '' });
    component['clear']();
    expect(activeField().className).toBe('mt-2 sm:w-4 custom');
    expect(changed).toHaveBeenCalledWith({
      type: PropertyChangeType.VALUE,
      path: ['className'],
      value: 'mt-2 sm:w-4 custom',
    });
    expect(component.selectedVariant()).toBeUndefined();
  });

  it('unsets the property only when its last classes are removed', () => {
    activeField.set({ className: 'w-4\tw-8', fieldGroupClassName: '' });
    component['clear']();
    expect(changed).toHaveBeenCalledWith({ type: PropertyChangeType.CLEAR, path: ['className'] });
    expect(activeField()).not.toHaveProperty('className');
  });

  it('replaces all conflicts and reflects the new selection', () => {
    // Without a value list, only configured values count as this option's classes.
    fixture.componentRef.setInput('option', { ...width, valueList: undefined });
    activeField.set({ className: 'w-4\tw-8\nw-1x5 custom', fieldGroupClassName: '' });
    component.selectVariant('1.5');
    expect(activeField().className).toBe('w-1x5 custom w-1.5');
    expect(component.selectedVariant()).toBe('1.5');
    component.selectVariant('1.5');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('cleans local grid dependencies at every breakpoint but preserves child-grid metadata', () => {
    fixture.componentRef.setInput('option', system);
    fixture.componentRef.setInput('classType', ClassType.FIELD_GROUP_CLASS_NAME);
    activeField.set({
      className: 'col-span-2 custom',
      fieldGroupClassName: 'grid grid-cols-2 md:grid-rows-3 gap-4 custom',
    });
    component.selectVariant('grid');
    expect(changed).not.toHaveBeenCalled();
    component.selectVariant('flex');
    expect(activeField()).toEqual({
      className: 'col-span-2 custom',
      fieldGroupClassName: 'gap-4 custom flex',
    });
  });

  it('clears dependencies on the correct property using the full configuration', () => {
    config.className.push({
      name: 'Custom dependencies',
      options: [
        {
          name: 'Grid item',
          value: 'item',
          variants: ['1'],
          hasBreakpoints: true,
          dependsOn: { type: ClassType.FIELD_GROUP_CLASS_NAME, value: 'grid' },
        },
      ],
    });
    fixture.componentRef.setInput('option', system);
    fixture.componentRef.setInput('classType', ClassType.FIELD_GROUP_CLASS_NAME);
    activeField.set({ className: 'item-1 sm:item-1 custom', fieldGroupClassName: 'grid' });
    component['clear']();
    expect(changed).toHaveBeenNthCalledWith(1, {
      type: PropertyChangeType.CLEAR,
      path: ['fieldGroupClassName'],
    });
    expect(changed).toHaveBeenNthCalledWith(2, {
      type: PropertyChangeType.VALUE,
      path: ['className'],
      value: 'custom',
    });
    expect(activeField()).toEqual({ className: 'custom' });
  });

  it('updates only the requested responsive breakpoint', () => {
    fixture.componentRef.setInput('breakpoint', tailwindConfig.breakpoints[1]);
    activeField.set({ className: 'w-4 sm:w-8 md:w-4 hover:sm:w-4', fieldGroupClassName: '' });
    component.selectVariant('1/2');
    expect(activeField().className).toBe('w-4 md:w-4 hover:sm:w-4 sm:w-1/2');
    expect(component.selectedVariant()).toBe('1/2');
    component['clear']();
    expect(activeField().className).toBe('w-4 md:w-4 hover:sm:w-4');
  });

  it('does not rewrite unrelated class properties or sanitize preexisting invalid dependencies', () => {
    activeField.set({ className: 'w-4', fieldGroupClassName: 'grid-cols-2\tcustom' });
    component.selectVariant('8');
    expect(activeField().fieldGroupClassName).toBe('grid-cols-2\tcustom');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('reflects raw class edits and rejects unconfigured selections', () => {
    activeField.set({ className: 'w-1/2', fieldGroupClassName: '' });
    expect(component.selectedVariant()).toBe('1/2');
    activeField.set({ className: 'w-4', fieldGroupClassName: '' });
    expect(component.selectedVariant()).toBe('4');
    component.selectVariant('invalid');
    expect(changed).not.toHaveBeenCalled();
  });

  it('handles null class values emitted when the last chip is removed', () => {
    activeField.set({ className: null, fieldGroupClassName: null });
    expect(component.selectedVariant()).toBeUndefined();
    component.selectVariant('4');
    expect(activeField()).toEqual({ className: 'w-4', fieldGroupClassName: null });
    expect(component.selectedVariant()).toBe('4');
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
