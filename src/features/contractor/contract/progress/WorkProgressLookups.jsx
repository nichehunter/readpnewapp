const workProgressLookups = {
  dictionaryIds: {
    equipmentType: null,
    gender: null,
    idType: null,
    owner: null,
    connectionType: null,
  },

  poles: async ({ contractId, locationId }) => {
    return [];
  },

  lines: async ({ contractId, locationId }) => {
    return [];
  },

  boundaries: async ({ contractId, locationId }) => {
    return [];
  },
};

export default workProgressLookups;
