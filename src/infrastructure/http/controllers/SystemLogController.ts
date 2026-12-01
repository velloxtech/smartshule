import {IAcademicRepository} from '../../../core/ports/repositories/IAcademicRepository';
import {ValidationError} from '../../../core/domain/shared/Errors';
import { Response, NextFunction } from 'express';
import { SystemLogUseCases } from '../../../application/system-logs/SystemLogUseCases';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

export class SystemLogController {
  constructor(private readonly useCases: SystemLogUseCases,private readonly academic?:IAcademicRepository) {}

  public listLogs = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const {
        schoolId,
        category,
        level,
        status,
        action,
        search,
        startDate,
        endDate,
        page = '1',
        limit = '25'
      } = req.query;

      const userSchoolId = req.user?.schoolId || (schoolId as string);

      const result = await this.useCases.listLogs(
        {
          schoolId: userSchoolId,
          category: category as string,
          level: level as string,
          status: status as string,
          action: action as string,
          search: search as string,
          startDate: startDate as string,
          endDate: endDate as string
        },
        parseInt(page as string, 10) || 1,
        parseInt(limit as string, 10) || 25
      );

      return res.status(200).json({
        success: true,
        data: result.logs.map((l) => l.toJSON()),
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages
        }
      });
    } catch (err) {
      next(err);
    }
  };

  public getStats = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const schoolId = (req.query.schoolId as string) || req.user?.schoolId;
      const stats = await this.useCases.getStats(schoolId);

      return res.status(200).json({
        success: true,
        data: stats
      });
    } catch (err) {
      next(err);
    }
  };

  public getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string;
      const log = await this.useCases.getLogById(id);

      if (!log) {
        return res.status(404).json({
          success: false,
          message: 'System audit log entry not found'
        });
      }

      return res.status(200).json({
        success: true,
        data: log.toJSON()
      });
    } catch (err) {
      next(err);
    }
  };

  public downloadLogsCsv = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const {
        schoolId,
        category,
        level,
        status,
        action,
        search,
        startDate,
        endDate
      } = req.query;

      const userSchoolId = req.user?.schoolId || (schoolId as string);

      const csv = await this.useCases.exportLogsCsv({
        schoolId: userSchoolId,
        category: category as string,
        level: level as string,
        status: status as string,
        action: action as string,
        search: search as string,
        startDate: startDate as string,
        endDate: endDate as string
      });

      const today = new Date().toISOString().split('T')[0];
      const filename = `Grace_Seeds_School_system_logs_${today}.csv`;

      const school=userSchoolId?await this.academic?.getSchool(userSchoolId):null;
      if(!school?.name)throw new ValidationError('Select a school with configured letterhead details before exporting its audit report.');
      const cell=(value:string)=>'"'+(/^[=+@-]/.test(value.trimStart())?"'":'')+value.replace(/"/g,'""')+'"';
      const heading=[['School',school.name],['Address',school.address],['Telephone',school.phone],['Email',school.email],['Motto',school.motto]].filter(([,value])=>Boolean(value)).map(row=>row.map(value=>cell(value!)).join(',')).join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send('\ufeff'+heading+'\r\n\r\n'+csv);
    } catch (err) {
      next(err);
    }
  };
}
