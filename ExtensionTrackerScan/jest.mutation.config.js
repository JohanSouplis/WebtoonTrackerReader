const { projects } = require("./jest.config.js");

module.exports = projects.find(({ displayName }) => displayName === "core");
