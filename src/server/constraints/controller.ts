import { QuestionPageController } from "@defra/forms-engine-plugin/controllers/index.js";
import Wreck from "@hapi/wreck";

export class ConstraintsPageController extends QuestionPageController {

  makeGetRouteHandler() {

    return async (request, context, h) => {
      const action = request.query.action

      if(!action) {
        console.log("Making API call to jsonplaceholder");
        const { payload } = await Wreck.get(
          "https://www.planning.data.gov.uk/entity.json?latitude=51.5074&longitude=-0.1278&dataset=conservation-area&dataset=listed-building&dataset=green-belt&dataset=flood-risk-zone&dataset=article-4-direction-area&dataset=tree-preservation-zone&limit=100",
          { json: true }
        );
        //console.log(`Data fetched from server: ${JSON.stringify(payload)}`);
        //json - conditions
        return h.view('constraints/index', { data: { payload }, completedConstraints: context.state.contraints });
      }

      const constraint = request.query.constraint
      if(action === "edit" && constraint) {
        return h.view('constraint/editor') // show the user a text field
      }
    };
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      const action = request.query.action
      const constraint = request.query.constraint

      if (action === "edit" && constraint) {
        context.state.constaints = { // when they
          [request.query.constraint]: request.payload
        }
      }
    }
  }

}
