import connectionMetas from "./connectionMetas.js";
import * as connections from "./connections.js";

// Under auth.organizations.policy: tenant the build rejects a connection type
// with no tenant capability in connectionMetas, and the runtime refuses a
// build declaration its export does not back. Both halves must name every
// connection type and agree.
describe("tenant capability", () => {
  for (const [name, connection] of Object.entries(connections)) {
    test(`${name} declares the same tenant capability at build and runtime`, () => {
      expect(typeof connectionMetas[name]?.tenant).toBe("boolean");
      expect(connection.meta?.tenant).toBe(connectionMetas[name].tenant);
    });
  }
});
