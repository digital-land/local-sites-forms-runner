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
      const { action, constraintId, constraintInput } = request.payload

      if (action === "edit" && constraintId) {
        // user is posting the text field for an individual constraint. save it.

        // validate first
        context.state.userConstraintInput = { // when they
          [constraintId]: constraintInput
        }

        await this.setState(request, context.state) // persist the state with the new constraint input        

        return h.redirect(request.path) // redirect them back to the constraints page where they can see the task list 
      }

      if(!action) {
         const { payload } = await Wreck.get(
          "https://www.planning.data.gov.uk/entity.json?latitude=51.5074&longitude=-0.1278&dataset=conservation-area&dataset=listed-building&dataset=green-belt&dataset=flood-risk-zone&dataset=article-4-direction-area&dataset=tree-preservation-zone&limit=100",
          { json: true }
        );

        if (payload.length != Object.keys(context.state.userConstraintInput).length) {
          // throw an error because the user has not completed all the constraints
          // to avoid consistency issues with the data you'll probably want to store this data 
          // in the state so that you can compare the cached value to the user value
          // e.g. context.state.userConstraintInput compare to context.state.tempConstraintDataFromApi
        }

        // call the main post handler to route them to the next page
        return super.makePostRouteHandler()(request, context, h)      
      }
    }
  }

}
