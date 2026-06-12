let selectedNodeName = null;

function getConnectedNodes(client) {
  return Array.from(client.kazagumo.shoukaku.nodes.values())
    .filter(node => node.state === 1);
}

module.exports = {
  setSelectedNode: (client, nodeName) => {
    const node = client.kazagumo.shoukaku.nodes.get(nodeName);
    if (!node || node.state !== 1) return false;
    selectedNodeName = nodeName;
    return true;
  },

  getSelectedNode: () => selectedNodeName,

  /**
   * Deterministically assigns a Lavalink node to a server based on Guild ID.
   * If the assigned node is offline, it will automatically hash to another online node.
   * 
   * @param {Object} client The Discord client
   * @param {String} guildId The ID of the guild
   * @returns {String|null} The name of the ideal node, or null if no nodes are connected
   */
  getIdealNode: (client, guildId) => {
    if (selectedNodeName) {
      const selectedNode = client.kazagumo.shoukaku.nodes.get(selectedNodeName);
      if (selectedNode?.state === 1) return selectedNodeName;
      selectedNodeName = null;
    }

    // Get all connected nodes (state === 1 means CONNECTED in Shoukaku)
    const nodes = getConnectedNodes(client);

    if (nodes.length === 0) return null;

    // Sort deterministically by name so that the hash remains stable for the same set of online nodes
    nodes.sort((a, b) => a.name.localeCompare(b.name));

    // Simple hash: use BigInt of guildId modulo number of nodes
    try {
      const index = Number(BigInt(guildId) % BigInt(nodes.length));
      return nodes[index].name;
    } catch (err) {
      // Fallback if guildId is not numeric or missing
      return nodes[0].name;
    }
  },

  getConnectedNodes,
};
