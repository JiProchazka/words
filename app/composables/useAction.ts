/**
 * Runs one async action at a time for a button or a form: `busy` is true while it runs, and a failure
 * becomes an error toast. `run` resolves to the action's result, or undefined when it failed.
 */
export function useAction() {
  const busy = ref(false)

  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    busy.value = true
    try {
      return await action()
    }
    catch (e) {
      toastError(e)
      return undefined
    }
    finally {
      busy.value = false
    }
  }

  return { busy, run }
}
