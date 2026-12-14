import schema from "./schema.js";
import AnalyticsPipeline from "./AnalyticsPipeline/AnalyticsPipeline.js";

// Read-only by construction: AnalyticsPipeline is the connection's only
// request, and validatePipeline rejects every write stage.
const ReportingData = {
  schema,
  // Runtime tenant contract declaration: AnalyticsPipeline enforces the wall
  // by putting the verdict's $match first on the root collection and inside
  // every $lookup (analytics/scopePipeline.js). Data-set journeys redirect it:
  // it reads only from databaseUri and databaseName (mongo/getMongoDb.js).
  meta: { tenant: true, dataSet: "redirect" },
  requests: {
    AnalyticsPipeline,
  },
};

export default ReportingData;
