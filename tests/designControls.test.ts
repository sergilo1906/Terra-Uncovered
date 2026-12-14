// Comprovem l'estat i el contracte accessible dels controls sense sensors ni emmagatzematge.
import { Button, Choices, IconButton, Metric, Progress, Toggle } from '../src/components/v2/Primitives';

jest.mock('../src/design/ThemeContext', () => ({
  useDesignTheme: () => ({ colors: jest.requireActual('../src/design/tokens').lightColors }),
}));

test('blocks a pending action and retains its accessible label and busy state', () => {
  const button = Button({ label: 'Continuar', pending: true, onPress: jest.fn() });
  expect(button.props.accessibilityLabel).toBe('Continuar');
  expect(button.props.disabled).toBe(true);
  expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
});

test('announces editorial panels as expanded while preserving a custom accessible name', () => {
  const onPress = jest.fn();
  const control = Button({ label: 'Filtros', accessibilityLabel: 'Filtros de expediciones', expanded: true, compact: true, onPress });
  expect(control.props.accessibilityLabel).toBe('Filtros de expediciones');
  expect(control.props.accessibilityState.expanded).toBe(true);
  control.props.onPress();
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('uses the icon control boundary even when a floating action is disabled', () => {
  const control = IconButton({ icon: 'locate', label: 'Centrar ubicación', disabled: true, floating: true, onPress: jest.fn() });
  const appearance = control.props.style({ pressed: false })[1];
  expect(appearance.borderColor).toBeTruthy();
  expect(appearance.boxShadow).toBeUndefined();
  expect(control.props.disabled).toBe(true);
});

test('keeps switches controlled and announces their current state on the whole row', () => {
  const onChange = jest.fn();
  const control = Toggle({ label: 'Reducir movimiento', value: true, onChange });
  expect(control.props.accessibilityRole).toBe('switch');
  expect(control.props.accessibilityState.checked).toBe(true);
  control.props.onPress();
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(false);
});

test('announces filters as buttons and uses tab semantics for actual tab panels', () => {
  const props = { label: 'Periodo', value: 'week', onChange: jest.fn(),
    options: [{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }] };
  const filter = Choices(props);
  const tabs = Choices({ ...props, tabs: true });
  expect(filter.props.children[0].props.accessibilityRole).toBe('button');
  expect(tabs.props.accessibilityRole).toBe('tablist');
  expect(tabs.props.children[0].props).toMatchObject({ accessibilityRole: 'tab', selected: true });
  expect(tabs.props.children[1].props.selected).toBe(false);
  tabs.props.children[1].props.onPress();
  expect(props.onChange).toHaveBeenCalledWith('month');
});

test('distinguishes unknown progress and announces metrics as one localized reading', () => {
  expect(Progress({ label: 'Colección', value: NaN }).props.accessibilityValue).toBeUndefined();
  expect(Progress({ label: 'Colección', value: 0 }).props.accessibilityValue).toEqual({ min: 0, max: 100, now: 0 });
  expect(Progress({ label: 'Colección', value: 0.999 }).props.accessibilityValue.now).toBe(99);
  expect(Metric({ label: 'Superficie', value: '2,4 km²' }).props.accessibilityLabel).toBe('Superficie: 2,4 km²');
});
