import React, { useEffect, useState } from 'react';
import axios from 'axios';

function AdminDashboard({ token, apiBase }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!token) { setError('Not authenticated'); setLoading(false); return; }
      setLoading(true);
      setError('');
      try {
        // Try the documented admin alias first, then fallback
        const headers = { Authorization: 'Bearer ' + token };
        let r;
        try {
          r = await axios.get((apiBase || '') + '/api/admin/overview', { headers });
        } catch (e) {
          // Fallback to original route
          r = await axios.get((apiBase || '') + '/api/overview', { headers });
        }
        if (!cancelled) setMetrics(r.data?.metrics || []);
      } catch (e) {
        if (!cancelled) {
          if (e.response?.status === 403) setError('You do not have permission to view this dashboard.');
          else setError('Failed to load overview.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [token, apiBase]);

  if (loading) return <p>Loading...</p>;
  if (error) return <div className="info-text">{error}</div>;
  if (!metrics || metrics.length === 0) return <div className="info-text">No data yet.</div>;

  return (
    <div className="dashboard-view">
      <h2>Team Overview</h2>
      <p className="info-text">Overview of tasks, throughput, and learned capabilities across all users.</p>
      <div style={{overflowX:'auto'}}>
        <table style={{width:'100%', borderCollapse:'collapse'}}>
          <thead>
            <tr>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>User</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Total</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Completed</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Completion %</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Avg Priority</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Avg Speed Ratio</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Learned Speed</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Capabilities</th>
              <th style={{textAlign:'left', padding:'8px', borderBottom:'2px solid #e0e0e0'}}>Throughput (7d)</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m, idx)=>(
              <tr key={idx} style={{borderBottom:'1px solid #eee'}}>
                <td style={{padding:'8px'}}>{m.user.name} <span style={{color:'#666'}}>({m.user.email})</span></td>
                <td style={{padding:'8px'}}>{m.totalTasks}</td>
                <td style={{padding:'8px'}}>{m.completedTasks}</td>
                <td style={{padding:'8px'}}>{(m.completionRate*100).toFixed(0)}%</td>
                <td style={{padding:'8px'}}>{(m.avgPriority*100).toFixed(0)}%</td>
                <td style={{padding:'8px'}}>{m.avgSpeedRatio ? m.avgSpeedRatio.toFixed(2) : 'N/A'}</td>
                <td style={{padding:'8px'}}>{m.learnedSpeedMultiplier ? m.learnedSpeedMultiplier.toFixed(2) : 'N/A'}</td>
                <td style={{padding:'8px', maxWidth:'240px'}}>
                  {(m.capabilities && m.capabilities.length)
                    ? m.capabilities
                        .map(cap => {
                          const prettyType = cap.type.replace(/_/g, ' ');
                          const valueStr = typeof cap.value === 'number' ? cap.value.toFixed(2) : String(cap.value);
                          const confStr = `${Math.round(((cap.confidence ?? 0) * 100))}%`;
                          return `${prettyType}: ${valueStr} (${confStr})`;
                        })
                        .join(', ')
                    : 'None'}
                </td>
                <td style={{padding:'8px'}}>{m.recentThroughput}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AdminDashboard;



