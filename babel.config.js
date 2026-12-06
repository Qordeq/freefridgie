module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Міграції Drizzle (.sql) вбудовуються в бандл як рядки.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
