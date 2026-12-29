import React from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider, useTheme } from '../ThemeContext';
import { PaymentProvider, usePayment } from '../PaymentContext';
import { NotificationProvider, useNotifications } from '../NotificationContext';
import { theme } from '../../theme';

let captured;

const ThemeProbe = () => {
  captured = useTheme();
  return null;
};

const PaymentProbe = () => {
  captured = usePayment();
  return null;
};

const NotificationProbe = () => {
  captured = useNotifications();
  return null;
};

describe('ThemeContext', () => {
  it('provides the shared theme', () => {
    renderer.create(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );
    expect(captured).toBe(theme);
  });
});

describe('PaymentContext', () => {
  it('provides a context value', () => {
    renderer.create(
      <PaymentProvider>
        <PaymentProbe />
      </PaymentProvider>
    );
    expect(captured).toBeDefined();
  });
});

describe('NotificationContext', () => {
  it('provides a context value', () => {
    renderer.create(
      <NotificationProvider>
        <NotificationProbe />
      </NotificationProvider>
    );
    expect(captured).toBeDefined();
  });
});
