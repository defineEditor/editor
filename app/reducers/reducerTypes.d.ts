// Types of the functions which change the state. The actions are not typed yet: their content is
// described in comments of the functions.

/** A reducer: gets undefined when the store is created */
export type Reducer<State> = (state: State | undefined, action: any) => State;

/** Changes the state for one kind of action; option is what the function takes in addition */
export type Update<State> = (state: State, action: any, option?: any) => State;
