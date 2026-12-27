interface INavigatorConnection {
  connection?: { saveData?: boolean; effectiveType?: string };
}

/** Nobody asked for the extra beauty, so it must not cost a slow network. */
export const isDataPrecious = (): boolean => {
  const { connection } = navigator as INavigatorConnection;
  return (
    !!connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? '')
  );
};
