import { useState, useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import API from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Trophy } from 'lucide-react';

export function Leaderboard() {
    const { t } = useLanguage();
    const [data, setData] = useState([]);

    useEffect(() => {
        API.get('/leaderboard').then(r => setData(r.data)).catch(() => {});
    }, []);

    return (
        <Card data-testid="leaderboard-card">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Trophy size={20} className="text-yellow-500" />
                    {t('top_performers')}
                </CardTitle>
            </CardHeader>
            <CardContent>
                {data.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-8">{t('no_data')}</p>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-16">{t('rank')}</TableHead>
                                <TableHead>{t('name')}</TableHead>
                                <TableHead>{t('branch')}</TableHead>
                                <TableHead className="text-right">{t('average_score')}</TableHead>
                                <TableHead className="text-right">{t('tests_taken')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.map((item) => (
                                <TableRow key={item.rank} data-testid={`leaderboard-row-${item.rank}`}>
                                    <TableCell>
                                        {item.rank <= 3 ? (
                                            <Badge variant="outline" className={
                                                item.rank === 1 ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                                                item.rank === 2 ? 'bg-slate-100 text-slate-700 border-slate-200' :
                                                'bg-orange-100 text-orange-700 border-orange-200'
                                            }>#{item.rank}</Badge>
                                        ) : <span className="text-slate-500">#{item.rank}</span>}
                                    </TableCell>
                                    <TableCell className="font-medium">{item.student_name}</TableCell>
                                    <TableCell><Badge variant="outline">{item.branch}</Badge></TableCell>
                                    <TableCell className="text-right font-semibold">{item.average_score}%</TableCell>
                                    <TableCell className="text-right text-slate-500">{item.total_tests}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    );
}
