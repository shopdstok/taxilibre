import React from 'react';
import renderer, { act } from 'react-test-renderer';
import * as Location from 'expo-location';
import { LocationProvider, useLocation } from '../LocationContext';

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

let captured;
const Probe = () => {
  captured = useLocation();
  return null;
};

const renderProvider = async () => {
  let tree;
  await act(async () => {
    tree = renderer.create(
      <LocationProvider>
        <Probe />
      </LocationProvider>
    );
  });
  return tree;
};

describe('LocationContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    captured = undefined;
  });

  it('requests permission on mount and exposes current location', async () => {
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    Location.getCurrentPositionAsync.mockResolvedValue({
      coords: { latitude: 48.8566, longitude: 2.3522 },
    });

    await renderProvider();

    expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalled();
    expect(Location.getCurrentPositionAsync).toHaveBeenCalled();
    expect(captured.currentLocation).toEqual({ latitude: 48.8566, longitude: 2.3522 });
    expect(captured.locationPermission).toBe('granted');
    expect(typeof captured.requestLocationPermission).toBe('function');
  });

  it('keeps location null when permission is denied', async () => {
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });

    await renderProvider();

    expect(captured.currentLocation).toBeNull();
    expect(captured.locationPermission).toBe('denied');
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('throws when useLocation is used outside the provider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => {
      renderer.create(<Probe />);
    }).toThrow('useLocation must be used within a LocationProvider');
    spy.mockRestore();
  });
});
