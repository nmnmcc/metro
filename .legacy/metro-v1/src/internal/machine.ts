/** Props of a Zag machine with `id` made optional and `dir` provided by `MetroProvider`. */
export type MachineProps<Props> = Omit<Props, "id" | "dir"> & { id?: string };
