import { QuestionPageController } from "@defra/forms-engine-plugin/controllers/index.js";
import Wreck from "@hapi/wreck";

export class ConstraintsPageController extends QuestionPageController {

  makeGetRouteHandler() {

    return async (request, context, h) => {
      console.log("Making API call to jsonplaceholder");
      const { payload } = await Wreck.get(
        "https://fake-json-api.mock.beeceptor.com/users",
        { json: true }
      );
      console.log(`Data fetched from server: ${JSON.stringify(payload)}`);
      //json - conditions
      return h.view('constraints/index', { data: { payload } });
    };
  }

}
