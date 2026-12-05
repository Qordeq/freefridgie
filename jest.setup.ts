// Моки нативних модулів для Jest.
// MMKV сам перемикається на in-memory реалізацію в Jest (isTest), але імпортує nitro-модулі.
jest.mock('react-native-nitro-modules', () => ({
  NitroModules: { createHybridObject: jest.fn() },
}));
