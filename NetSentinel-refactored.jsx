import React, { useEffect, useCallback, useMemo } from 'react';

// Constants for magic numbers
const CONTAINER_RESET_VALUE = 0;
const NETWORK_NODE_SIZE = 100;

const NetworkNode = React.memo(({ id, onClick }) => {
    return <div style={{ width: NETWORK_NODE_SIZE, height: NETWORK_NODE_SIZE }} onClick={() => onClick(id)}>{id}</div>;
});

const NetSentinelDashboard = () => {
    const [nodes, setNodes] = React.useState([]);

    // useEffect dependency array fixed
    useEffect(() => {
        // Fetch nodes and set state
        fetchNodes();
    }, []);

    // Memoizing the render of nodes to improve performance
    const renderedNodes = useMemo(() => {
        return nodes.map(node => <NetworkNode key={node.id} id={node.id} onClick={handleNodeClick} />);
    }, [nodes]);

    const handleNodeClick = useCallback((id) => {
        // Handle node click
        console.log('Node clicked:', id);
    }, []);

    const resetContainment = () => {
        // Improved containment reset logic 
        setNodes(CONTAINER_RESET_VALUE);
    };

    return (
        <div>
            <h1>Net Sentinel Dashboard</h1>
            <button onClick={resetContainment}>Reset Containment</button>
            <div role="grid" aria-label="Network nodes grid">
                {renderedNodes}
            </div>
        </div>
    );
};

export default NetSentinelDashboard;
